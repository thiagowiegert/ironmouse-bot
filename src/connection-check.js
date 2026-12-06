import makeWASocket, { useMultiFileAuthState, Browsers } from 'baileys';
import pino from 'pino';
import { lookup } from 'node:dns/promises';
import { withTempJob } from './cleanup.js';
import { logError } from './diagnostics.js';
import { connectionHint } from './connection-help.js';
import { bundledVersion, versionAfter405 } from './wa-version.js';
console.log('Diagnóstico sin usar tu sesión ni enviar mensajes.');
let dnsOK = false;
for (const host of ['web.whatsapp.com', 'github.com']) {
  try { await lookup(host); console.log(`DNS ${host}: OK`); if (host === 'web.whatsapp.com') dnsOK = true; }
  catch (error) { console.error(`DNS ${host}: ${error.code} — ${error.message}`); }
}
async function probe(version) {
  return withTempJob('download', async dir => {
    const { state } = await useMultiFileAuthState(dir);
    let socket, timeout, done = false;
    try {
      return await new Promise(resolve => {
        const finish = result => { if (done) return; done = true; clearTimeout(timeout); resolve(result); };
        timeout = setTimeout(() => finish({ error: new Error('WhatsApp no entregó QR en 30 segundos.') }), 30000);
        socket = makeWASocket({ auth: state, version, logger: pino({ level: 'silent' }), browser: Browsers.ubuntu('Chrome'), syncFullHistory: false });
        socket.ev.on('connection.update', update => {
          if (update.qr) finish({ ok: true });
          if (update.connection === 'close') finish({ error: update.lastDisconnect?.error || new Error('Conexión cerrada.') });
        });
      });
    } finally { clearTimeout(timeout); socket?.end(undefined); }
  });
}
if (dnsOK) {
  let version = bundledVersion;
  const rejected = new Set();
  try {
    while (true) {
      console.log('Probando protocolo:', version.join('.'));
      const result = await probe(version);
      if (result.ok) { console.log('CONEXIÓN OK: WhatsApp entregó un QR temporal. No se vinculó ninguna cuenta.'); break; }
      logError('Prueba de conexión', result.error);
      if (result.error?.output?.statusCode !== 405) { console.log(connectionHint(result.error)); process.exitCode = 1; break; }
      rejected.add(version.join('.'));
      console.log('Rechazo 405: consultando otra revisión del protocolo…');
      version = await versionAfter405(rejected);
    }
  } catch (error) { logError('Recuperación del protocolo', error); process.exitCode = 1; }
} else { console.error('Primero debe funcionar el DNS de WhatsApp.'); process.exitCode = 1; }
