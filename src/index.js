import config from '../config.js';
import { reconnectPlan, isTransientAckError } from './reconnect.js';
import { startCleanup } from './cleanup.js';
import { bundledVersion, versionAfter405 } from './wa-version.js';
import { connectionHint } from './connection-help.js';
import { selectAuthDirectory } from './auth-selection.js';
import { createSubbotManager } from './subbots.js';
import { logError } from './diagnostics.js';
import { createMediaCache } from './media-cache.js';
import { hasSession, credentialSaver } from './session.js';
import { banner, status, color } from './console.js';
import makeWASocket, { useMultiFileAuthState, DisconnectReason, Browsers } from 'baileys';
import pino from 'pino';
import qr from 'qrcode-terminal';
import { createInterface } from 'node:readline/promises';
import { mkdir, open, readFile, unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { makeHandler } from './handler.js';

process.chdir(fileURLToPath(new URL('..', import.meta.url)));
banner();
await mkdir('auth', { recursive: true });
const lockPath = 'auth/bot.lock';
try {
  const handle = await open(lockPath, 'wx'); await handle.writeFile(String(process.pid)); await handle.close();
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  const pid = Number(await readFile(lockPath, 'utf8'));
  let alive = true;
  try { process.kill(pid, 0); } catch (e) { if (e.code === 'ESRCH') alive = false; }
  if (alive) { status('Ya hay una instancia ejecutándose. Cierra la otra ventana.'); process.exit(1); }
  await unlink(lockPath);
  const handle = await open(lockPath, 'wx'); await handle.writeFile(String(process.pid)); await handle.close();
}
let socket, timer, credentials, mediaCache, subbots, stopCleanup, stopping = false, failures = 0;
async function stop() {
  if (stopping) return;
  stopping = true; clearTimeout(timer); socket?.end(undefined);
  try { await credentials?.save(); await credentials?.flush(); await mediaCache?.flush(); await subbots?.shutdown(); } catch { status('No se pudo guardar la sesión al cerrar.', 'red'); }
  await stopCleanup?.();
  await unlink(lockPath).catch(() => {}); process.exit(0);
}
process.on('SIGINT', stop); process.on('SIGTERM', stop);
stopCleanup = startCleanup(result => {
  if (result.removed.length) status('Limpieza: ' + result.removed.length + ' temporales/registros antiguos eliminados.', 'gray');
  for (const item of result.errors) status('Limpieza omitida: ' + item.file + ' (' + item.error + ')', 'yellow');
}, error => logError('Limpieza automática', error));
const selectedAuth = await selectAuthDirectory(process.cwd(), process.argv.includes('--new'));
if (process.argv.includes('--new')) console.log('Nueva vinculación: se conserva la sesión anterior hasta que conecte la nueva.');
const { state, saveCreds } = await useMultiFileAuthState(selectedAuth.path);
credentials = credentialSaver(saveCreds);
mediaCache = await createMediaCache(selectedAuth.path + '/media-cache.json');
subbots = await createSubbotManager('subbots', { getMainIdentity: () => ({
  id: socket?.user?.id || state.creds.me?.id,
  lid: socket?.user?.lid || state.creds.me?.lid
}) });
let subbotsRestored = false;
if (hasSession(state.creds)) status('Sesión guardada encontrada. Reconectando sin QR...', 'green');
let mode = process.argv.includes('--code') ? 'code' : process.argv.includes('--qr') ? 'qr' : undefined;
let phone;
if (!hasSession(state.creds)) {
  const rl = createInterface({ input: process.stdin, output: process.stdout });
  if (!mode) mode = (await rl.question(color('1) QR  |  2) Código de 8 caracteres  |  Elige [1/2]: ', 'yellow'))).trim() === '2' ? 'code' : 'qr';
  if (mode === 'code') {
    do { phone = (await rl.question('Número del bot con país, sin + (ej. 595981234567): ')).replace(/[+\s()-]/g, ''); }
    while (!/^[1-9]\d{7,14}$/.test(phone));
  }
  rl.close();
}
const logger = pino({ level: 'silent' });
let protocolVersion = bundledVersion;
const rejectedVersions = new Set();
async function connect() {
  if (stopping) return;
  let requested = false, closed = false;
  console.log('Protocolo WhatsApp:', protocolVersion.join('.'));
  socket = makeWASocket({ auth: state, version: protocolVersion, logger, browser: Browsers.ubuntu('Chrome'), syncFullHistory: false, markOnlineOnConnect: false });
  const current = socket;
  current.ev.on('creds.update', () => credentials.save().catch(error => logError('Guardado de sesión', error)));
  current.ev.on('connection.update', async update => {
    try {
      if (current !== socket || stopping) return;
      if (update.qr && !hasSession(state.creds)) {
        if (mode === 'code' && !requested) {
          requested = true;
          const code = await current.requestPairingCode(phone);
          status('Código de vinculación: ' + code.match(/.{1,4}/g).join('-'), 'yellow');
          status('WhatsApp > Dispositivos vinculados > Vincular con número de teléfono.');
        } else if (mode !== 'code') {
          status('Escanea desde WhatsApp > Dispositivos vinculados > Vincular dispositivo:');
          qr.generate(update.qr, { small: true });
        }
      }
      if (update.connection === 'open') {
        failures = 0;
        await credentials.save();
        await selectedAuth.commit();
        status(`${config.botName} conectado. Envía #menu desde WhatsApp. Ctrl+C para detener.`, 'green');
        try {
          const notice = JSON.parse(await readFile('auth/restart-notice.json', 'utf8'));
          if (notice?.jid) {
            if (notice.key) await current.sendMessage(notice.jid, { react: { text: '✅', key: notice.key } });
            await current.sendMessage(notice.jid, { text: `✅ ${config.botName} se reinició correctamente. Versión ${config.version}.` });
          }
          await unlink('auth/restart-notice.json');
        } catch (error) {
          if (error.code !== 'ENOENT') logError('Confirmación de reinicio', error);
        }
        if (!subbotsRestored) {
          subbotsRestored = true;
          subbots.restore().catch(error => logError('Restauración de sub-bots', error));
        }
      }
      if (update.connection === 'close' && !closed && !stopping) {
        closed = true;
        const error = update.lastDisconnect?.error;
        const disconnectCode = error?.output?.statusCode;
        const ackStreamError = isTransientAckError(error);
        if (disconnectCode === 405) {
          rejectedVersions.add(protocolVersion.join('.'));
          console.log('WhatsApp rechazó el protocolo. Consultando una revisión actualizada…');
          protocolVersion = await versionAfter405(rejectedVersions);
          if (!stopping) timer = setTimeout(() => connect().catch(async e => { logError('Reconexión con protocolo actualizado', e); await stop(); }), 1000);
          return;
        }
        if (disconnectCode !== DisconnectReason.restartRequired) {
          logError('Conexión principal cerrada', error || new Error('WhatsApp cerró la conexión sin motivo detallado.'));
          const hint = connectionHint(error);
          if (hint) console.log(hint);
        }
        if (!ackStreamError && [DisconnectReason.loggedOut, DisconnectReason.connectionReplaced, DisconnectReason.badSession, DisconnectReason.forbidden].includes(disconnectCode)) {
          status('Sesión cerrada o reemplazada. Revisa los dispositivos vinculados. Para volver a vincular, renombra auth con el bot detenido.');
          await stop(); return;
        }
        const plan = ackStreamError
          ? reconnectPlan(408, ++failures, hasSession(state.creds))
          : reconnectPlan(disconnectCode, ++failures, hasSession(state.creds));
        if (!plan.retry) { console.error('No se pudo conectar después de 3 reintentos. Ejecuta DIAGNOSTICAR.cmd y revisa el error mostrado.'); await stop(); return; }
        const delay = plan.delay;
        status(`Reconectando en ${delay / 1000}s...`);
        timer = setTimeout(() => connect().catch(async error => { logError('Inicio de conexión', error); await stop(); }), delay);
      }
    } catch (error) { logError('Actualización de conexión/vinculación', error); await stop(); }
  });
  const handler = makeHandler(current, undefined, { subbots, findQuoted: (jid, id) => mediaCache.get(jid, id) });
  current.ev.on('messaging-history.set', ({ messages }) => {
    mediaCache.remember(messages || []).catch(() => status('No se pudo guardar la caché de medios.', 'yellow'));
  });
  current.ev.on('messages.upsert', ({ messages, type }) => {
    mediaCache.remember(messages).catch(() => status('No se pudo guardar la caché de medios.', 'yellow'));
    if (type !== 'notify') return;
    for (const message of messages) handler(message).catch(error => logError('Procesamiento de mensaje', error));
  });
}
await connect().catch(async error => { logError('Inicio del bot', error); await stop(); });









