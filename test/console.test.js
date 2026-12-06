import test from 'node:test';
import assert from 'node:assert/strict';
import { senderNumber, clean } from '../src/console.js';
import { makeHandler } from '../src/handler.js';


test('número correcto en privado, grupo, cuenta propia y LID', async () => {
  const socket = { user: { id: '595981111111:2@s.whatsapp.net' }, signalRepository: { lidMapping: { getPNForLID: async () => '595982222222@s.whatsapp.net' } } };
  const sender = key => senderNumber(socket, { key });
  assert.equal(await sender({ remoteJid: '595983333333@s.whatsapp.net' }), '+595983333333');
  assert.equal(await sender({ remoteJid: '123@g.us', participant: '999@lid', participantAlt: '595984444444@s.whatsapp.net' }), '+595984444444');
  assert.equal(await sender({ remoteJid: '595983333333@s.whatsapp.net', fromMe: true }), '+595981111111');
  assert.equal(await sender({ remoteJid: '999@lid' }), '+595982222222');
  assert.match(await senderNumber({}, { key: { remoteJid: '999@lid' } }), /Número no disponible/);
  assert.ok(!clean('\x1b[31m\ntexto').includes('\x1b'));
});
test('registra una vez cada comando; ignora mensajes normales; tarjetas eliminadas', async () => {
  const logs = [], sent = [];
  const handler = makeHandler({ sendMessage: async (_, body) => body.text && sent.push(body.text) }, async (_, msg, command) => logs.push(command));
  const message = (id, text) => ({ key: { id, remoteJid: '595981111111@s.whatsapp.net' }, messageTimestamp: Math.floor(Date.now() / 1000), message: { conversation: text } });
  await handler(message('1', '#menu')); await handler(message('1', '#menu'));
  await handler(message('2', 'hola')); await handler(message('3', '#botones datos'));
  assert.deepEqual(logs, ['menu', 'botones']);
  assert.equal(sent.length, 2); assert.match(sent[1], /desconocido/);
  assert.doesNotMatch(sent[0], /#botones|#entrega|#texto/);
});


