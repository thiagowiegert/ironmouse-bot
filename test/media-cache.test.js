import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createMediaCache } from '../src/media-cache.js';
import { makeHandler } from '../src/handler.js';

test('cita sin adjunto recupera el video por ID y chat, incluso después de reiniciar', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ironmouse-cache-test-'));
  try {
    const path = join(dir, 'media.json');
    const cache = await createMediaCache(path);
    await cache.remember([{ key: { remoteJid: '123@s.whatsapp.net', id: 'video-original' }, messageTimestamp: Date.now()/1000,
      message: { videoMessage: { mimetype: 'video/mp4', mediaKey: Buffer.from('test'), caption: 'private caption' } } }]);
    await cache.flush();
    const restored = await createMediaCache(path);
    const video = restored.get('123@s.whatsapp.net', 'video-original');
    assert.equal(video.videoMessage.caption, undefined);
    assert.ok(Buffer.isBuffer(video.videoMessage.mediaKey));
    assert.equal(restored.get('other@s.whatsapp.net', 'video-original'), undefined);
    let sent = false;
    const handler = makeHandler({ sendMessage: async () => {} }, async () => {}, {
      findQuoted: (jid, id) => restored.get(jid, id),
      withDownloaded: async (media, fn) => { assert.equal(media.type, 'video'); return fn('path'); },
      soundMedia: async () => ({}), sendSoundSticker: async () => { sent = true; }
    });
    await handler({ key: { remoteJid: '123@s.whatsapp.net', id: 'command' }, messageTimestamp: Date.now()/1000,
      message: { extendedTextMessage: { text: '#saud', contextInfo: { stanzaId: 'video-original' } } } });
    assert.ok(sent);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('no recupera un archivo vencido ni usa otro mensaje como sustituto', async () => {
  const cache = await createMediaCache();
  await cache.remember([{ key: { remoteJid: 'chat', id: 'old' }, messageTimestamp: Date.now()/1000 - 90000, message: { videoMessage: {} } }]);
  assert.equal(cache.get('chat', 'old'), undefined);
  assert.equal(cache.get('chat', 'missing'), undefined);
});
