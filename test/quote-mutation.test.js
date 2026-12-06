import test from 'node:test';
import assert from 'node:assert/strict';
import { generateWAMessageFromContent } from 'baileys';
import { makeHandler } from '../src/handler.js';

test('Procesando Sticker no borra la cita al preparar la respuesta con Baileys real', async () => {
  const message = {
    key: { id: 'command', remoteJid: '123@s.whatsapp.net', fromMe: false },
    messageTimestamp: Math.floor(Date.now()/1000),
    message: { extendedTextMessage: { text: '#saud', contextInfo: {
      stanzaId: 'original-video', participant: '123@s.whatsapp.net',
      quotedMessage: { videoMessage: { mimetype: 'video/mp4' } }
    } } }
  };
  const replies = []; let soundSent = false;
  const socket = {
    sendMessage: async (jid, body, options) => {
      if (!body.text) return;
      replies.push(body.text);
      return generateWAMessageFromContent(jid, { extendedTextMessage: { text: body.text } }, {
        userJid: '456@s.whatsapp.net', quoted: options?.quoted
      });
    }
  };
  const handler = makeHandler(socket, async () => {}, {
    withDownloaded: async (media, action) => { assert.equal(media.type, 'video'); return action('video'); },
    soundMedia: async () => ({}),
    sendSoundSticker: async () => { soundSent = true; }
  });
  await handler(message);
  assert.equal(replies[0], 'Procesando Sticker');
  assert.ok(soundSent, 'Debe procesar y enviar el sticker después del aviso');
  assert.equal(message.message.extendedTextMessage.contextInfo?.stanzaId, 'original-video');
});
