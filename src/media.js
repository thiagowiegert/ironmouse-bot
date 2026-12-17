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
    // Mantiene 20 FPS y 512 px durante todos los perfiles de calidad altos.
    // Solo reduce resolución cuando el WebP supera el límite de 500 KB de WhatsApp.
    const profiles = [
      // Primero intentamos conservar la máxima calidad posible. Las siguientes
      // entradas son únicamente respaldos para el límite de 500 KB de WhatsApp.
      [512, 20, 95], [512, 20, 90], [512, 20, 85], [512, 20, 78], [512, 20, 70],
      [480, 20, 68], [416, 20, 62], [384, 20, 56],
      [320, 20, 48], [256, 20, 40], [192, 20, 30], [128, 20, 20],
      // Perfiles de emergencia: se mantiene el audio y solo se reduce FPS
      // cuando ningún WebP a 20 FPS cabe en el límite de WhatsApp.
      [96, 15, 15], [80, 12, 12], [64, 10, 10], [48, 8, 8], [32, 6, 5]
    ];
    for (const [size, fps, quality] of profiles) {
      // Las stickers del bot siempre llenan el lienzo cuadrado 1:1. Lanczos
      // conserva más detalle que bilinear aunque el video tenga otra proporción.
      const filter = `fps=${fps},scale=${size}:${size}:flags=lanczos,scale=512:512:flags=lanczos,setsar=1`;
      await runFFmpeg(['-i', input, '-t', String(durationMs / 1000), '-an', '-vf', filter, '-c:v', 'libwebp_anim', '-preset', 'picture', '-compression_level', '6', '-lossless', '0', '-quality', String(quality), '-loop', '0', output]);
      sticker = await readFile(output);
      // The animation encoder can collapse still footage into a static WebP.
      // Sound stickers need an animated container even when the picture does not move.
      if (!((await sharp(sticker, { animated: true }).metadata()).pages > 1)) {
        await runFFmpeg(['-i', input, '-t', String(durationMs / 1000), '-an', '-vf', filter, '-c:v', 'libwebp', '-preset', 'picture', '-compression_level', '6', '-lossless', '0', '-quality', String(quality), '-loop', '0', output]);
        sticker = await readFile(output);
      }
      if (sticker.length <= 500000) break;
    }
    if (sticker.length > 500000) throw Object.assign(new Error('El video es demasiado complejo.'), { code: 'STICKER_SIZE' });
    return { sticker, audio: await readFile(sound), durationMs };
  });
}









