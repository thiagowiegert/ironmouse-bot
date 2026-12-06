import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { proto } from 'baileys';
import { textOf, quotedOf, mediaOf } from '../src/commands.js';
import { stickerImage, soundMedia, runFFmpeg } from '../src/media.js';
import { buildSoundStickerWrapper, installSoundStickerEncoder, SOUND_STICKER_BYTES } from '../src/sound-sticker.ts';
import { makeHandler } from '../src/handler.js';

test('lee imágenes citadas y mensajes efímeros', () => {
  const message = { ephemeralMessage: { message: { extendedTextMessage: { text: '#s', contextInfo: { quotedMessage: { imageMessage: { mimetype: 'image/jpeg' } } } } } } };
  assert.equal(textOf(message), '#s'); assert.equal(mediaOf(quotedOf(message)).type, 'image');
});
test('imagen real se convierte a WebP 512x512 dentro del límite', async () => {
  const image = await sharp({ create: { width: 360, height: 640, channels: 4, background: '#28aabb' } }).png().toBuffer();
  const sticker = await stickerImage(image); const meta = await sharp(sticker).metadata();
  const stats = await sharp(sticker).stats(); assert.ok(stats.isOpaque, 'La imagen vertical llena el cuadrado sin bordes transparentes');
  assert.equal(meta.width, 512); assert.equal(meta.height, 512); assert.equal(meta.format, 'webp'); assert.ok(sticker.length <= 100000);
});
test('FFmpeg convierte video de 12 s a sticker sonoro de 10 s', { timeout: 120000 }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'th-test-'));
  try {
    const input = join(dir, 'input.mp4');
    await runFFmpeg(['-f', 'lavfi', '-i', 'color=c=blue:s=180x320:r=10', '-f', 'lavfi', '-i', 'sine=frequency=440:sample_rate=48000', '-t', '12', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', input]);
    const result = await soundMedia(input);
    assert.equal(result.audio.subarray(0,4).toString(), 'OggS');
    assert.ok(result.durationMs >= 9900 && result.durationMs <= 10000, 'Recorta el audio de 12 s a 10 s');
    const animated = await sharp(result.sticker, { animated: true }).metadata();
    const frameStats = await sharp(result.sticker).stats();
    assert.ok(frameStats.isOpaque, 'El video vertical llena el cuadrado sin bordes transparentes');
    assert.equal(animated.width, 512); assert.equal(animated.pageHeight || animated.height, 512);
    const duration = animated.delay.reduce((sum, ms) => sum + ms, 0);
    assert.ok(duration >= 9900 && duration <= 10100, 'El sticker animado dura 10 s');
    assert.equal(result.sticker.subarray(8,12).toString(), 'WEBP');
    assert.ok(result.sticker.length < 500000);
  } finally { await rm(dir, { recursive: true, force: true }); }
});
test('encoder sonoro conserva mensajes normales y añade wrapper 134', () => {
  const normal = { conversation: 'hola' }; const before = proto.Message.encode(normal).finish();
  installSoundStickerEncoder();
  assert.deepEqual(proto.Message.encode(normal).finish(), before);
  const wrapper = buildSoundStickerWrapper({ mimetype: 'image/webp' }, { mimetype: 'audio/ogg; codecs=opus' });
  const encoded = proto.Message.encode({ stickerMessage: {}, [SOUND_STICKER_BYTES]: wrapper }).finish();
  assert.equal(encoded[0], 0xb2); assert.equal(encoded[1], 0x08);
  assert.ok(encoded.length > wrapper.length);
});





