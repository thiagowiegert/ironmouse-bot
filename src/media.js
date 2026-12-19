import { withTempJob } from './cleanup.js';
import { downloadContentFromMessage } from 'baileys';
import sharp from 'sharp';
import { runFFmpeg } from './ffmpeg.js';
export { runFFmpeg } from './ffmpeg.js';
import { writeFile, readFile } from 'node:fs/promises';

import { join } from 'node:path';
import { createWriteStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
export async function withDownloaded(media, action, downloader = downloadContentFromMessage) {
  return withTempJob('download', async dir => {
    const path = join(dir, 'media');
    const stream = await downloader(media.data, media.downloadType || media.type);
    await pipeline(stream, createWriteStream(path));
    return await action(path);
  });
}
export async function stickerImage(buffer) {
  for (const quality of [80, 60, 40, 20]) {
    const output = await sharp(buffer, { limitInputPixels: 40000000 }).rotate().resize(512, 512, { fit: 'fill' }).webp({ quality }).toBuffer();
    if (output.length <= 100000) return output;
  }
  throw new Error('Esta imagen es demasiado compleja para el límite de sticker. Prueba otra.');
}
export async function soundMedia(visual) {
  return withTempJob('sticker', async dir => {
    const input = typeof visual === 'string' ? visual : join(dir, 'video');
    if (typeof visual !== 'string') await writeFile(input, visual);
    const sound = join(dir, 'audio.ogg');
    let converted;
    try {
      // Audio mono Opus de 64 kbps: conserva voces y música con más detalle sin
      // romper el contenedor de sticker con sonido de WhatsApp.
      converted = await runFFmpeg(['-i', input, '-t', '10', '-vn', '-map', '0:a:0', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-application', 'audio', '-frame_duration', '20', '-b:a', '64k', '-vbr', 'on', '-compression_level', '10', '-f', 'ogg', '-progress', 'pipe:1', sound]);
    } catch (error) {
      if (/matches no streams|does not contain any stream/i.test(error.stderr || '')) error.code = 'NO_AUDIO';
      throw error;
    }
    const times = [...converted.stdout.matchAll(/out_time_us=(\d+)/g)];
    const durationMs = Math.max(1, Math.min(10000, Number(times.at(-1)?.[1] || 10000000) / 1000));
    const output = join(dir, 'sticker.webp');
    let sticker;
    // WhatsApp limita el sticker visual a aproximadamente 500 KB. Se intenta
    // primero el formato estándar y solo se degrada si es necesario.
    const profiles = [
      [512, 30, 70], [512, 30, 60], [480, 30, 55], [416, 30, 48],
      [384, 30, 42], [320, 30, 35], [256, 30, 28], [192, 24, 22],
      [128, 20, 16], [96, 15, 12]
    ];
    for (const [size, fps, quality] of profiles) {
      // Las stickers del bot siempre llenan el lienzo cuadrado 1:1. Lanczos
      // conserva más detalle que bilinear aunque el video tenga otra proporción.
      const filter = `fps=${fps},scale=${size}:${size}:flags=lanczos,setsar=1`;
      await runFFmpeg(['-i', input, '-t', String(durationMs / 1000), '-an', '-vf', filter, '-r', String(fps), '-fps_mode', 'cfr', '-c:v', 'libwebp_anim', '-preset', 'picture', '-compression_level', '6', '-lossless', '0', '-quality', String(quality), '-loop', '0', output]);
      sticker = await readFile(output);
      // Segundo intento con el muxer WebP para fuentes que libwebp_anim trata
      // como una sola imagen; mantiene el contenedor compatible con WhatsApp.
      const animated = await sharp(sticker, { animated: true }).metadata();
      if (!animated.delay?.length) {
        await runFFmpeg(['-i', input, '-t', String(durationMs / 1000), '-an', '-vf', filter, '-r', String(fps), '-fps_mode', 'cfr', '-c:v', 'libwebp', '-preset', 'picture', '-compression_level', '6', '-lossless', '0', '-quality', String(quality), '-loop', '0', output]);
        sticker = await readFile(output);
      }
      if (sticker.length <= 500000) break;
    }
    if (sticker.length > 500000) throw Object.assign(new Error('El video es demasiado complejo.'), { code: 'STICKER_SIZE' });
    return { sticker, audio: await readFile(sound), durationMs };
  });
}









