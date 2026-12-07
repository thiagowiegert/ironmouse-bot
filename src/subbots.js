import makeWASocket, { useMultiFileAuthState, DisconnectReason, Browsers } from 'baileys';
import { reconnectPlan } from './reconnect.js';
import pino from 'pino';
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile, rename } from 'node:fs/promises';
import { join, resolve, basename } from 'node:path';
import { movableAuth, moveSessionFolder, sessionPhone } from './subbot-folder.js';
import { hasSession, credentialSaver } from './session.js';
import { createMediaCache } from './media-cache.js';
import { makeHandler } from './handler.js';
import { mainBotInGroup } from './subbot-group-guard.js';
import { logCommand, status } from './console.js';
import { logError } from './diagnostics.js';
import { qrImage } from './qr-image.js';
import defaults from './subbot-config.js';
import { bundledVersion, versionAfter405 } from './wa-version.js';

export async function createSubbotManager(root, overrides = {}) {
  root = resolve(root);
  const config = { ...defaults, ...overrides.config };
  const socketFactory = overrides.socketFactory || makeWASocket;
  const authFactory = overrides.authFactory || useMultiFileAuthState;
  const imageFactory = overrides.imageFactory || qrImage;
  const entries = new Map(); let shuttingDown = false, restoring = false;
  const logger = pino({ level: 'silent' });
  await mkdir(root, { recursive: true });
  const hash = value => createHash('sha256').update(value).digest('hex');

  async function metadata(entry, active) {
    const path = join(entry.dir, 'subbot.json');
    // Queue with credential writes so shutdown can await all persistent changes.
    entry.metaPending = (entry.metaPending || Promise.resolve()).catch(() => {}).then(async () => {
      await writeFile(`${path}.tmp`, JSON.stringify({ owner: entry.owner, id: entry.id, active }));
      await rename(`${path}.tmp`, path);
    });
    await entry.metaPending;
  }
  async function tell(entry, body) {
    if (entry.notify && !shuttingDown) await entry.notify(body);
  }
  async function nameFolder(entry) {
    const phone = sessionPhone(entry.state.creds);
    if (!phone || basename(entry.dir) === phone) return;
    await entry.saver.flush(); await entry.cache.flush(); await entry.metaPending;
    await entry.auth.relocate(() => moveSessionFolder(root, entry.dir, phone), async path => {
      entry.dir = path;
      entry.cache.relocate(join(path, 'media-cache.json'));
    });
    if (basename(entry.dir) !== phone) status('Ya existe una carpeta para ese número; se conservan ambas sesiones sin sobrescribir.', 'yellow');
  }
  async function close(entry) {
    entry.closed = true;
    clearTimeout(entry.retry);
    entry.socket?.end(undefined);
    await entry.relocation;
    await entry.saver?.save(); await entry.saver?.flush();
    await entry.cache?.flush(); await entry.metaPending;
  }
  async function fail(entry, error) {
    logError(`Sub-bot ${entry.id.slice(0, 8)}`, error);
    await close(entry).catch(e => logError('Cierre de sub-bot', e));
    await tell(entry, { text: 'No se pudo vincular o reconectar el sub-bot. Revisa la consola; puedes volver a intentarlo.' }).catch(() => {});
    if (!hasSession(entry.state?.creds)) entries.delete(entry.owner);
  }
  async function open(entry) {
    if (shuttingDown || entry.closed) return;
    let pairingRequested = false, closedOnce = false;
    const socket = socketFactory({ auth: entry.state, version: entry.version || bundledVersion, logger, browser: Browsers.ubuntu('Chrome'), syncFullHistory: false, markOnlineOnConnect: false });
    entry.socket = socket;
    socket.ev.on('creds.update', () => {
      entry.saver.save().catch(error => fail(entry, error));
    });
    // Serialize updates: do not overlap QR generation, persistence and reconnects.
    let updates = Promise.resolve();
    socket.ev.on('connection.update', update => {
      updates = updates.then(async () => {
        if (entry.closed || shuttingDown || entry.socket !== socket) return;
        if (update.qr && !hasSession(entry.state.creds)) {
          if (entry.mode === 'code') {
            if (!pairingRequested) {
              pairingRequested = true;
              const code = await socket.requestPairingCode(entry.phone);
              if (entry.closed || shuttingDown) return;
              await tell(entry, { text: `Código de vinculación: *${code.match(/.{1,4}/g).join('-')}*\nWhatsApp → Dispositivos vinculados → Vincular con número de teléfono. No compartas este código.` });
            }
          } else {
            const image = await imageFactory(update.qr);
            if (entry.closed || shuttingDown) return;
            await tell(entry, { image, caption: 'Escanea desde WhatsApp → Dispositivos vinculados → Vincular dispositivo. Usa el QR más reciente. Puedes abrir esta imagen en otra pantalla. No lo compartas.' });
          }
        }
        if (update.connection === 'open') {
          entry.attempts = 0; entry.connected = true;
          await entry.saver.save();
          entry.relocation = nameFolder(entry);
          await entry.relocation;
          await metadata(entry, true);
          status(`Sub-bot ${entry.id.slice(0, 8)} conectado.`, 'green');
          if (!entry.announced) {
            entry.announced = true;
            await tell(entry, { text: 'Sub-bot conectado ✅ Ya puedes usar #menu desde la cuenta vinculada.' });
          }
        }
        if (update.connection === 'close' && !closedOnce) {
          closedOnce = true; entry.connected = false;
          const code = update.lastDisconnect?.error?.output?.statusCode;
          if (code === 405) {
            entry.rejectedVersions ||= new Set();
            entry.rejectedVersions.add((entry.version || bundledVersion).join('.'));
            entry.version = await versionAfter405(entry.rejectedVersions);
          }
          if ([DisconnectReason.loggedOut, DisconnectReason.badSession, DisconnectReason.forbidden, DisconnectReason.connectionReplaced].includes(code)) {
            await metadata(entry, false); await close(entry); entries.delete(entry.owner);
            await tell(entry, { text: 'La sesión del sub-bot se cerró o fue reemplazada. Puedes pedir una nueva vinculación.' });
            return;
          }
          const plan = reconnectPlan(code, ++entry.attempts, hasSession(entry.state.creds), config.reconnectLimit);
          if (!plan.retry) throw new Error('Límite de reconexiones del sub-bot alcanzado.');
          const delay = plan.delay;
          status(`Sub-bot ${entry.id.slice(0, 8)}: reconectando en ${delay / 1000}s (código ${code ?? 'desconocido'}).`, 'yellow');
          entry.retry = setTimeout(() => open(entry).catch(error => fail(entry, error)), delay);
          entry.retry.unref?.();
        }
      }).catch(error => fail(entry, error));
    });
    const handler = makeHandler(socket, async (sock, msg, command) => {
      status(`Sub-bot ${entry.id.slice(0, 8)}`, 'gray');
      await logCommand(sock, msg, command);
    }, { isSubBot: true, shouldIgnoreGroup: jid => mainBotInGroup(socket, jid, overrides.getMainIdentity),
      subbots: manager, findQuoted: (jid, id) => entry.cache.get(jid, id) });
    socket.ev.on('messages.upsert', ({ messages, type }) => {
      if (entry.closed || entry.socket !== socket) return;
      Promise.resolve(entry.relocation).then(async () => {
        if (entry.closed) return;
        await entry.cache.remember(messages);
        if (type === 'notify') for (const message of messages) handler(message).catch(error => logError('Comando del sub-bot', error));
      }).catch(error => logError('Caché del sub-bot', error));
    });
    socket.ev.on('messaging-history.set', ({ messages }) => {
      if (!entry.closed) Promise.resolve(entry.relocation).then(() => entry.cache.remember(messages || [])).catch(error => logError('Historial del sub-bot', error));
    });
  }
  async function initialize(entry) {
    await mkdir(entry.dir, { recursive: true });
    const auth = await movableAuth(authFactory, entry.dir);
    entry.auth = auth;
    entry.state = auth.state; entry.saver = credentialSaver(auth.saveCreds);
    entry.cache = await createMediaCache(join(entry.dir, 'media-cache.json'));
    entry.closed = false; entry.attempts = 0;
  }
  const manager = {
    async cancel(owner) {
      const key = hash(owner), entry = entries.get(key);
      if (!entry) return 'No tienes una vinculación pendiente.';
      if (hasSession(entry.state?.creds)) return 'Tu sub-bot ya tiene sesión. Para desconectarlo, desvincula su dispositivo desde WhatsApp.';
      await close(entry); entries.delete(key);
      return 'Solicitud cancelada. Puedes pedir un nuevo #code o #qr.';
    },
    async start({ owner, mode, phone, notify }) {
      if (shuttingDown || restoring) return 'El bot se está iniciando o cerrando. Inténtalo en unos segundos.';
      if (!['qr', 'code'].includes(mode) || (mode === 'code' && !/^[1-9]\d{7,14}$/.test(phone || ''))) throw new Error('Solicitud de vinculación inválida.');
      const ownerHash = hash(owner);
      const existing = entries.get(ownerHash);
      if (existing && !existing.closed) return existing.connected ? 'Ya tienes un sub-bot conectado.' : 'Ya hay una vinculación o reconexión en curso. Completa la solicitud. Para cancelarla usa #cancelar.';
      if ([...entries.values()].filter(e => !e.closed).length >= config.maxSubbots) return `Se alcanzó el límite de ${config.maxSubbots} sub-bots. Desvincula uno desde WhatsApp para liberar espacio.`;
      if (phone && [...entries.values()].some(e => !e.closed && (e.phone === phone || e.state?.creds.me?.id?.replace(/:\d+@/, '@').split('@')[0] === phone))) return 'Ese número ya tiene una solicitud o sesión activa.';
      if (existing && hasSession(existing.state?.creds)) {
        existing.closed = false; existing.attempts = 0; existing.notify = notify;
        await open(existing); return 'Reconectando tu sesión de sub-bot guardada…';
      }
      const id = randomUUID();
      const entry = { owner: ownerHash, id, dir: join(root, id), mode, phone, notify, closed: false };
      entries.set(ownerHash, entry); // Reserve before awaiting to prevent duplicate concurrent requests.
      try {
        await initialize(entry); await metadata(entry, false);
        await open(entry);
        return 'Preparando la vinculación. Recibirás el QR o código en este chat. El bot no impone un tiempo máximo; WhatsApp puede renovar o invalidar el código.';
      } catch (error) { await fail(entry, error); return 'No se pudo iniciar la vinculación. Detalles en consola.'; }
    },
    async restore() {
      if (restoring || shuttingDown) return;
      restoring = true;
      try {
        const directories = await readdir(root, { withFileTypes: true });
        for (const dir of directories) {
          if (!dir.isDirectory() || !/^(?:[a-f0-9-]{36}|\d{8,15})$/.test(dir.name)) continue;
          if (entries.size >= config.maxSubbots) break;
          try {
            const path = join(root, dir.name);
            const meta = JSON.parse(await readFile(join(path, 'subbot.json'), 'utf8'));
            if (!meta.active || !/^[a-f0-9]{64}$/.test(meta.owner) || entries.has(meta.owner)) continue;
            const entry = { id: meta.id || dir.name, dir: path, owner: meta.owner, announced: true };
            await initialize(entry);
            if (!hasSession(entry.state.creds)) continue;
            entries.set(entry.owner, entry);
            await open(entry);
          } catch (error) { logError('Restauración de sub-bot', error); }
        }
      } finally { restoring = false; }
    },
    async shutdown() {
      shuttingDown = true;
      const results = await Promise.allSettled([...entries.values()].map(close));
      for (const result of results) if (result.status === 'rejected') logError('Guardado de sub-bot', result.reason);
    }
  };
  return manager;
}
