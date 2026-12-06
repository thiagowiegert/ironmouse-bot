import test from 'node:test';
import assert from 'node:assert/strict';
import { makeHandler } from '../src/handler.js';
const msg = (command, quoted) => ({ key: { id: 'test', remoteJid: '123@s.whatsapp.net' }, messageTimestamp: Date.now()/1000, message: { extendedTextMessage: { text: command, contextInfo: { quotedMessage: quoted } } } });
function setup(overrides = {}) {
  const calls = [];
  const socket = { sendMessage: async (_, body) => calls.push(body) };
  const handle = makeHandler(socket, async () => {}, {
    withDownloaded: async (_, fn) => fn('video'), soundMedia: async () => ({ sticker: Buffer.from('webp') }),
    sendSoundSticker: async () => calls.push({ sound: true }), ...overrides
  });
  return { calls, handle };
}
test('saud reacciona y avisa antes de procesar y termina con éxito', async () => {
  const { calls, handle } = setup();
  await handle(msg('#saud', { videoMessage: {} }));
  assert.deepEqual(calls.map(x => x.react?.text || x.text || x.sound), ['⏳', 'Procesando Sticker', true, '✅']);
});
test('saud rechaza imagen y audio; error de conversión reacciona y explica etapa', async () => {
  const invalid = setup(); await invalid.handle(msg('#saud', { imageMessage: {} }));
  assert.ok(invalid.calls.some(x => x.react?.text === '❌'));
  assert.ok(!invalid.calls.some(x => x.sound));
  const failed = setup({ soundMedia: async () => { throw new Error('failure'); } });
  await failed.handle(msg('#saud', { videoMessage: {} }));
  assert.ok(failed.calls.some(x => x.text?.includes('Detalles en la consola')));
  assert.ok(failed.calls.some(x => x.react?.text === '❌'));
});
test('menu, ping y sticker reaccionan; una reacción fallida no bloquea el menú', async () => {
  for (const command of ['menu', 'ping', 's']) {
    const { calls, handle } = setup({ stickerImage: async () => Buffer.from('webp') });
    await handle(msg(`#${command}`, { imageMessage: {} }));
    assert.equal(calls[0].react.text, '⏳'); assert.equal(calls.at(-1).react.text, '✅');
  }
  const texts = [];
  const handle = makeHandler({ sendMessage: async (_, body) => { if (body.react) throw new Error('reaction failed'); texts.push(body.text); } }, async () => {});
  await handle(msg('#menu')); assert.match(texts[0], /Ironmouse-Bot/);
});

