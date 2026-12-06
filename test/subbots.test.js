import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import sharp from 'sharp';
import { createSubbotManager } from '../src/subbots.js';
import { qrImage } from '../src/qr-image.js';
import { requestSubbot } from '../src/subbot-request.js';
import { groupName, logCommand } from '../src/console.js';

async function until(predicate) {
  for (let i = 0; i < 100; i++) { if (predicate()) return; await new Promise(resolve => setTimeout(resolve, 10)); }
  assert.fail('La operación no terminó');
}
test('QR PNG legible con margen y resolución de módulos entera', async () => {
  const buffer = await qrImage('test-only-qr-payload');
  const meta = await sharp(buffer).metadata();
  assert.equal(meta.format, 'png'); assert.equal(meta.width, meta.height);
  assert.equal(meta.width % 6, 0);
  const { data } = await sharp(buffer).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.equal(data[0], 255); assert.ok(data.includes(0));
});
test('código, QR, duplicados, aislamiento, cancelación y restauración independiente', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ironmouse-subbots-'));
  const sockets = [], notices = [];
  const options = {
    config: { maxSubbots: 2 },
    imageFactory: async value => Buffer.from(value),
    authFactory: async dir => {
      let creds;
      try { creds = JSON.parse(await readFile(join(dir, 'creds.json'), 'utf8')); } catch { creds = { registered: false }; }
      return { state: { creds, keys: {} }, saveCreds: () => writeFile(join(dir, 'creds.json'), JSON.stringify(creds)) };
    },
    socketFactory: ({ auth }) => {
      const socket = { ev: new EventEmitter(), auth, codes: 0, ended: false, messages: [],
        requestPairingCode: async function(phone) { this.codes++; this.phone = phone; return 'ABCD1234'; },
        end: function() { this.ended = true; }, sendMessage: async function(jid, body) { this.messages.push({ jid, body }); } };
      sockets.push(socket); return socket;
    }
  };
  let manager = await createSubbotManager(root, options);
  try {
    const notify = async body => notices.push(body);
    await manager.start({ owner: 'alice', mode: 'code', phone: '595981111111', notify });
    assert.equal(sockets.length, 1);
    sockets[0].ev.emit('connection.update', { qr: 'qr1' });
    sockets[0].ev.emit('connection.update', { qr: 'qr2' });
    await until(() => notices.some(n => n.text?.includes('ABCD-1234')));
    assert.equal(sockets[0].codes, 1);
    await manager.start({ owner: 'alice', mode: 'code', phone: '595981111111', notify });
    assert.equal(sockets.length, 1);
    await manager.start({ owner: 'bob', mode: 'qr', notify });
    sockets[1].ev.emit('connection.update', { qr: 'png-content' });
    await until(() => notices.some(n => n.image));
    assert.ok((await manager.start({ owner: 'third', mode: 'qr', notify })).includes('límite'));
    assert.notEqual(sockets[0].auth, sockets[1].auth);
    sockets[0].auth.creds.me = { id: '595981111111@s.whatsapp.net' };
    sockets[0].ev.emit('connection.update', { connection: 'open' });
    await until(() => notices.some(n => n.text?.includes('Sub-bot conectado')));
    assert.equal(JSON.parse(await readFile(join(root, '595981111111', 'creds.json'), 'utf8')).me.id, '595981111111@s.whatsapp.net');
    await manager.cancel('bob'); assert.ok(sockets[1].ended); assert.ok(!sockets[0].ended);
    await manager.shutdown();
    manager = await createSubbotManager(root, options);
    await manager.restore();
    assert.equal(sockets.length, 3);
    assert.equal(sockets[2].auth.creds.me.id, '595981111111@s.whatsapp.net');
    assert.equal(sockets[2].codes, 0);
    const requester = '595982222222@s.whatsapp.net';
    const command = (id, text) => ({ key: { id, remoteJid: requester, fromMe: false }, messageTimestamp: Date.now()/1000, message: { conversation: text } });
    sockets[2].ev.emit('messages.upsert', { type: 'notify', messages: [command('nested-qr', '#qr')] });
    await until(() => sockets.length === 4);
    await until(() => sockets[3].ev.listenerCount('connection.update') > 0);
    sockets[3].ev.emit('connection.update', { qr: 'nested-qr' });
    await until(() => sockets[2].messages.some(m => m.jid === requester && m.body.image));
    // The request made through a child uses the same global manager and limit.
    assert.match(await manager.start({ owner: 'fourth', mode: 'qr', notify }), /límite/);
    sockets[2].ev.emit('messages.upsert', { type: 'notify', messages: [command('nested-cancel', '#cancelar')] });
    await until(() => sockets[3].ended);
    await until(() => sockets[2].messages.some(m => m.body.text?.includes('Solicitud cancelada')));
    sockets[2].ev.emit('messages.upsert', { type: 'notify', messages: [command('nested-code', '#code 595982222222')] });
    await until(() => sockets.length === 5);
    await until(() => sockets[4].ev.listenerCount('connection.update') > 0);
    sockets[4].ev.emit('connection.update', { qr: 'code-trigger' });
    await until(() => sockets[2].messages.some(m => m.body.text?.includes('ABCD-1234')));
  } finally { await manager.shutdown(); await rm(root, { recursive: true, force: true }); }
});
test('no vincula en grupos y avisa si falta el gestor compartido', async () => {
  let started = false; const replies = [];
  const base = { services: { subbots: { start: async () => { started = true; } } }, reply: async text => replies.push(text), args: [] };
  await requestSubbot({ ...base, jid: 'group@g.us' }, 'qr');
  await requestSubbot({ ...base, jid: '123@s.whatsapp.net', services: { isSubBot: true } }, 'qr');
  assert.equal(started, false); assert.equal(replies.length, 2);
});
test('consola muestra nombre del grupo y en privado solo identifica por número', async () => {
  let lookups = 0;
  const socket = { groupMetadata: async () => { lookups++; return { subject: 'Mi grupo' }; } };
  assert.equal(await groupName(socket, 'group@g.us'), 'Mi grupo');
  assert.equal(await groupName(socket, 'group@g.us'), 'Mi grupo'); assert.equal(lookups, 1);
  const lines = [], original = console.log;
  console.log = value => lines.push(value);
  try {
    await logCommand(socket, { key: { remoteJid: 'group@g.us', participant: '595981111111@s.whatsapp.net' } }, 'menu');
    await logCommand(socket, { key: { remoteJid: '595982222222@s.whatsapp.net' }, pushName: 'No imprimir' }, 'ping');
  } finally { console.log = original; }
  assert.match(lines[0], /Mi grupo/); assert.doesNotMatch(lines[0], /group@g.us/);
  assert.match(lines[1], /595982222222/); assert.doesNotMatch(lines[1], /No imprimir|Grupo:/);
});

