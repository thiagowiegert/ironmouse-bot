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
      converted = await runFFmpeg(['-i', input, '-t', '10', '-vn', '-map', '0:a:0', '-ac', '1', '-ar', '48000', '-c:a', 'libopus', '-application', 'audio', '-b:a', '64k', '-vbr', 'on', '-compression_level', '10', '-progress', 'pipe:1', sound]);
    } catch (error) {
      if (/matches no streams|does not contain any stream/i.test(error.stderr || '')) error.code = 'NO_AUDIO';
      throw error;
    }
    const times = [...converted.stdout.matchAll(/out_time_us=(\d+)/g)];
    const durationMs = Math.max(1, Math.min(10000, Number(times.at(-1)?.[1] || 10000000) / 1000));
    const output = join(dir, 'sticker.webp');
    let sticker;
    // Preserve 15 FPS and duration; reduce spatial detail before sacrificing motion.
    // Prioriza resolución, FPS y calidad; solo baja el perfil si supera 500 KB.
    const profiles = [[512, 20, 75], [512, 15, 65], [384, 15, 50], [256, 15, 35], [192, 15, 25], [128, 15, 15], [96, 15, 8], [64, 15, 5]];
    for (const [size, fps, quality] of profiles) {
      const filter = `fps=${fps},scale=${size}:${size},scale=512:512:flags=bilinear,setsar=1`;
      await runFFmpeg(['-i', input, '-t', String(durationMs / 1000), '-an', '-vf', filter, '-c:v', 'libwebp_anim', '-quality', String(quality), '-loop', '0', output]);
      sticker = await readFile(output);
      // The animation encoder can collapse still footage into a static WebP.
      // Sound stickers need an animated container even when the picture does not move.
      if (!((await sharp(sticker, { animated: true }).metadata()).pages > 1)) {
        await runFFmpeg(['-i', input, '-t', String(durationMs / 1000), '-an', '-vf', filter, '-c:v', 'libwebp', '-quality', String(quality), '-loop', '0', output]);
        sticker = await readFile(output);
      }
      if (sticker.length <= 500000) break;
    }
    if (sticker.length > 500000) throw Object.assign(new Error('El video es demasiado complejo.'), { code: 'STICKER_SIZE' });
    return { sticker, audio: await readFile(sound), durationMs };
  });
}
