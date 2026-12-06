import { ffmpegPath, runFFmpeg } from './ffmpeg.js';
console.log(`Plataforma: ${process.platform}/${process.arch} · Node ${process.versions.node}`);
let failed = false;
for (const [name, check] of [
  ['sharp (imágenes)', async () => {
    const { default: sharp } = await import('sharp');
    await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } }).webp().toBuffer();
  }],
  ['Baileys', () => import('baileys')],
  ['FFmpeg y códecs', async () => {
    console.log(`FFmpeg: ${ffmpegPath}`);
    const { stdout } = await runFFmpeg(['-encoders']);
    for (const codec of ['libwebp', 'libwebp_anim', 'libopus', 'libmp3lame', 'libx264']) {
      if (!new RegExp(`\\b${codec}\\b`).test(stdout)) throw new Error(`Falta el codificador ${codec}`);
    }
  }]
]) {
  try { await check(); console.log(`${name}: OK`); }
  catch (error) { failed = true; console.error(`${name}: ${error.message}`); }
}
process.exitCode = failed ? 1 : 0;
