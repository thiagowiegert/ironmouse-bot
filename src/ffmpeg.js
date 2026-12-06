import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const require = createRequire(import.meta.url);
const exec = promisify(execFile);

export function selectFFmpeg({ env = process.env, platform = process.platform,
  bundled = () => require('ffmpeg-static'), exists = existsSync } = {}) {
  if (env.FFMPEG_PATH?.trim()) return env.FFMPEG_PATH.trim();
  // Android no puede ejecutar los binarios Linux de ffmpeg-static.
  if (platform !== 'android' && !env.TERMUX_VERSION) {
    try { const path = bundled(); if (path && exists(path)) return path; } catch {}
  }
  return 'ffmpeg';
}

export const ffmpegPath = selectFFmpeg();
export async function runFFmpeg(args) {
  try {
    return await exec(ffmpegPath, ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
      timeout: 180000, maxBuffer: 1024 * 1024, windowsHide: true
    });
  } catch (error) {
    if (error.code === 'ENOENT') throw new Error('No se encontró FFmpeg. Instálalo en el sistema o configura FFMPEG_PATH con la ruta del ejecutable.', { cause: error });
    throw error;
  }
}
