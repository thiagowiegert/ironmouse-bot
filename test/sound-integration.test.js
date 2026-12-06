import sharp from 'sharp';
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runFFmpeg, soundMedia } from '../src/media.js';
import { sendSoundSticker, SOUND_STICKER_BYTES } from '../src/sound-sticker.ts';

test('video complejo se comprime y prepara audio cifrado/envelope sonoro', { timeout: 180000 }, async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ironmouse-complex-'));
  try {
    const input = join(dir, 'motion.mp4');
    await runFFmpeg(['-f','lavfi','-i','testsrc2=size=640x480:rate=30','-f','lavfi','-i','sine=frequency=440:sample_rate=48000','-vf','noise=alls=40:allf=t','-t','10','-c:v','libx264','-preset','ultrafast','-c:a','aac',input]);
    const result = await soundMedia(input);
    assert.ok(result.sticker.length <= 500000);
    const animation = await sharp(result.sticker, { animated: true }).metadata();
    const duration = animation.delay.reduce((sum, ms) => sum + ms, 0);
    assert.ok(animation.pages >= 145, 'El video con movimiento conserva unos 150 fotogramas en 10 s');
    assert.ok(duration >= 9900 && duration <= 10100);
    assert.ok(animation.delay.every(ms => ms >= 60 && ms <= 75), 'No cae a 4 FPS al comprimir');
    console.log('Animación validada:', animation.pages, 'fotogramas,', duration, 'ms,', result.sticker.length, 'bytes');
    assert.ok(result.durationMs >= 9900);
    const types = []; let content;
    const socket = {
      user: { id: '123@s.whatsapp.net' },
      waUploadToServer: async (path, options) => {
        assert.ok((await readFile(path)).length > 0); types.push(options.mediaType);
        return { mediaUrl: 'https://example.invalid/media', directPath: '/test' };
      },
      relayMessage: async (_, message) => { content = message; }
    };
    await sendSoundSticker(socket, '456@s.whatsapp.net', result);
    assert.deepEqual(types, ['sticker', 'audio']);
    assert.ok(content[SOUND_STICKER_BYTES]?.length > 0);
    const silent = join(dir, 'silent.mp4');
    await runFFmpeg(['-i',input,'-an','-c:v','copy',silent]);
    await assert.rejects(soundMedia(silent), { code: 'NO_AUDIO' });
  } finally { await rm(dir, { recursive: true, force: true }); }
});


