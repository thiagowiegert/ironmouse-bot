import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const exec = promisify(execFile);
// Resolver relativo al proyecto, no al directorio desde el que se abrió el CMD.
// Así funciona aunque el usuario ejecute el acceso directo desde otra carpeta.
const bundledName = process.platform === 'win32' ? 'yt-dlp.exe' : 'yt-dlp';
export const ytdlpPath = process.env.YTDLP_PATH?.trim() ||
  fileURLToPath(new URL('../tools/' + bundledName, import.meta.url));

export async function runYtDlp(url, { audio = false } = {}) {
  if (!existsSync(ytdlpPath)) throw new Error('No se encontró yt-dlp. Ejecuta el script de instalación para tu sistema.');
  const args = ['--no-warnings', '--no-playlist', '--dump-single-json', '--no-check-certificates', url];
  const { stdout } = await exec(ytdlpPath, args, { timeout: 180000, maxBuffer: 8 * 1024 * 1024 });
  const data = JSON.parse(stdout);
  const formats = (data.formats || []).filter(item => typeof item.url === 'string' && item.url.startsWith('https://'));
  const format = audio
    ? formats.filter(item => item.acodec && item.acodec !== 'none').sort((a, b) => (b.abr || 0) - (a.abr || 0))[0]
    : formats.filter(item => item.vcodec && item.vcodec !== 'none').sort((a, b) => (b.height || 0) - (a.height || 0))[0];
  if (!format?.url) throw new Error('yt-dlp no encontró un archivo descargable.');
  return { url: format.url, title: String(data.title || 'Descarga').replace(/[\x00-\x1f<>:"/\\|?*]/g, '').slice(0, 100) || 'Descarga' };
}

