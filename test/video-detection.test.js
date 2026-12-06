import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { mediaOf, quotedOf, textOf } from '../src/commands.js';
import { withDownloaded } from '../src/media.js';
import { makeHandler } from '../src/handler.js';

const variants = [
  { videoMessage: { mimetype: 'video/mp4' } },
  { ptvMessage: { mimetype: 'video/mp4' } },
  { documentMessage: { mimetype: 'video/mp4' } },
  { documentWithCaptionMessage: { message: { documentMessage: { mimetype: 'application/octet-stream', fileName: 'clip.MP4', caption: '#saud' } } } },
  { ephemeralMessage: { message: { videoMessage: { mimetype: 'video/mp4' } } } }
];
test('saud reconoce videos normales, circulares y documentos citados', async () => {
  for (const quotedMessage of variants) {
    const body = { extendedTextMessage: { text: '#saud', contextInfo: { quotedMessage } } };
    assert.equal(mediaOf(quotedOf(body)).type, 'video');
    let sent = false;
    const handler = makeHandler({ sendMessage: async () => {} }, async () => {}, {
      withDownloaded: async (media, action) => { assert.equal(media.type, 'video'); return action('file'); },
      soundMedia: async () => ({}), sendSoundSticker: async () => { sent = true; }
    });
    await handler({ key: { id: 'test', remoteJid: '123@s.whatsapp.net' }, messageTimestamp: Date.now()/1000, message: body });
    assert.ok(sent);
  }
});
test('el video enviado como archivo usa la clave de documento al descargar', async () => {
  const media = mediaOf(variants[3]);
  assert.equal(textOf(variants[3]), '#saud');
  await withDownloaded(media, async () => {}, async (_, type) => {
    assert.equal(type, 'document'); return Readable.from([Buffer.from('test')]);
  });
  assert.equal(mediaOf({ documentMessage: { mimetype: 'application/pdf', fileName: 'invoice.pdf' } }), undefined);
});
