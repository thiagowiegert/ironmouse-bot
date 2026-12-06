import config from '../config.js';
import { join } from 'node:path';
import { stat } from 'node:fs/promises';
import { downloadFile } from './youtube.js';
import { withTempJob } from './cleanup.js';
import { runFFmpeg } from './media.js';

export function xUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Usa un enlace válido de X (Twitter).'); }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port ||
      !['x.com', 'www.x.com', 'mobile.x.com', 'twitter.com', 'www.twitter.com', 'mobile.twitter.com', 'm.twitter.com'].includes(url.hostname)) {
    throw new Error('Usa un enlace válido de X (Twitter).');
  }
  if (!/^\/(?:[\w]+\/status|i\/web\/status)\/\d+(?:\/video\/[1-9]\d*)?\/?$/.test(url.pathname)) {
    throw new Error('El enlace debe apuntar a una publicación de X (Twitter).');
  }
  url.protocol = 'https:';
  url.hash = '';
  return url.href;
}

function pixels(format) {
  const resolution = /^(\d+)x(\d+)$/.exec(format.resolution || '');
  const width = Number(format.width || resolution?.[1]);
  const height = Number(format.height || resolution?.[2]);
  return Number.isFinite(width * height) && width > 0 && height > 0 ? width * height : 0;
}

export async function requestX(value, { apiKey = config.sylphyyApiKey, fetchImpl = fetch } = {}) {
  const endpoint = new URL('https://sylphyy.xyz/download/x');
  endpoint.searchParams.set('url', xUrl(value));
  const response = await fetchImpl(endpoint, {
    headers: apiKey?.trim() ? { 'X-API-Key': apiKey } : {},
    redirect: 'error', signal: AbortSignal.timeout(config.downloads.timeoutMs)
  });
  if (!response.ok) throw new Error(`Sylphyy respondió HTTP ${response.status}. No se pudo obtener el video de X.`);
  let data;
  try { data = await response.json(); } catch { throw new Error('Sylphyy no devolvió JSON válido.'); }
  if (data?.status !== true) {
    throw new Error('Sylphyy indicó un fallo en la consulta de X. No se recibió un resultado exitoso.');
  }
  if (data.result?.status != null && data.result.status !== 'success') {
    if (data.result.status === 'error' && typeof data.result.shellResp === 'string' &&
        /\bNo video could be found in this tweet\b/i.test(data.result.shellResp)) {
      const error = new Error('No se encontró un video descargable en la publicación de X.');
      error.code = 'X_VIDEO_NOT_FOUND';
      throw error;
    }
    throw new Error('El extractor de X de Sylphyy indicó un fallo.');
  }
  if (!Array.isArray(data.result?.formats)) {
    throw new Error('La respuesta de Sylphyy no contiene la lista de formatos de X esperada.');
  }
  // El ext del resultado puede ser m3u8: elegir entre sus formatos MP4 directos.
  const formats = data.result.formats.filter(format => {
    try {
      const url = new URL(format.url);
      return format.ext === 'mp4' && url.protocol === 'https:' && !url.username && !url.password && !url.port;
    } catch { return false; }
  }).sort((a, b) => pixels(b) - pixels(a));
  if (!formats.length) throw new Error('Sylphyy no devolvió un formato MP4 descargable de X.');
  return {
    url: formats[0].url,
    title: String(data.result.title || 'X (Twitter)').replace(/[\x00-\x1f<>:"/\\|?*]/g, '').slice(0, 100) || 'X (Twitter)'
  };
}

export async function executeX(ctx) {
  if (!ctx.args[0]) return ctx.reply('Usa #x seguido del enlace. Ejemplo: #x https://x.com/usuario/status/2112579127983448309');
  let url;
  try { url = xUrl(ctx.args[0]); } catch (error) { return ctx.reply(error.message); }
  await ctx.reply('Preparando video de X (Twitter)…');
  const deps = { requestX, downloadFile, withTempJob, runFFmpeg, ...ctx.services?.x };
  ctx.setStage('consulta a Sylphyy');
  const result = await deps.requestX(url);
  await deps.withTempJob('download', async directory => {
    const input = join(directory, 'original'), output = join(directory, 'x.mp4');
    ctx.setStage('descarga de X');
    await deps.downloadFile(result.url, input);
    ctx.setStage('preparación de X');
    await deps.runFFmpeg(['-i', input, '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy', '-movflags', '+faststart', output]);
    if ((await stat(output)).size > config.downloads.maxMB * 1024 * 1024) throw new Error('El video supera downloads.maxMB.');
    ctx.setStage('envío de X');
    await ctx.socket.sendMessage(ctx.jid, {
      video: { url: output }, mimetype: 'video/mp4', caption: result.title, fileName: `${result.title}.mp4`
    }, { quoted: ctx.quoteCopy() });
  });
}
