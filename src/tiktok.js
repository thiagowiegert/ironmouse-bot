import config from '../config.js';
import { join } from 'node:path';
import { stat } from 'node:fs/promises';
import { downloadFile } from './youtube.js';
import { withTempJob } from './cleanup.js';
import { runFFmpeg } from './media.js';

export function tiktokUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Usa un enlace válido de TikTok.'); }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port ||
      !['tiktok.com', 'www.tiktok.com', 'm.tiktok.com', 'vm.tiktok.com', 'vt.tiktok.com'].includes(url.hostname)) {
    throw new Error('Usa un enlace válido de TikTok.');
  }
  const short = ['vm.tiktok.com', 'vt.tiktok.com'].includes(url.hostname);
  if (!(short ? /^\/[\w-]+\/?$/ : /^\/(?:@[^/]+\/video\/\d+|t\/[\w-]+)\/?$/).test(url.pathname)) {
    throw new Error('El enlace debe apuntar a un video de TikTok.');
  }
  url.protocol = 'https:';
  url.hash = '';
  return url.href;
}

// Gohan documenta download=true para devolver el archivo directamente.
// prepare debe terminar antes de aceptar un proveedor (descarga y validación).
export async function requestTiktok(value, {
  apiKey = config.sylphyyApiKey, fetchImpl = fetch, random = Math.random,
  prepare = async result => result
} = {}) {
  const source = tiktokUrl(value);
  const providers = random() < 0.5 ? ['sylphyy', 'gohan'] : ['gohan', 'sylphyy'];
  for (const provider of providers) {
    try {
      let result;
      if (provider === 'sylphyy') {
        result = await requestSylphyy(source, { apiKey, fetchImpl });
      } else {
        const endpoint = new URL('https://api-gohan-v1.onrender.com/download/tiktok');
        endpoint.searchParams.set('url', source);
        endpoint.searchParams.set('download', 'true');
        result = { url: endpoint.href, title: 'TikTok' };
      }
      await prepare(result);
      return result;
    } catch {
      // No registrar respuestas externas, URLs firmadas ni credenciales.
    }
  }
  throw new Error('No se pudo descargar el video con ninguna API de TikTok. Inténtalo más tarde.');
}

async function requestSylphyy(value, { apiKey, fetchImpl }) {
  const endpoint = new URL('https://sylphyy.xyz/download/tiktok');
  endpoint.searchParams.set('url', tiktokUrl(value));
  const response = await fetchImpl(endpoint, {
    headers: apiKey?.trim() ? { 'X-API-Key': apiKey } : {},
    redirect: 'error', signal: AbortSignal.timeout(config.downloads.timeoutMs)
  });
  if (!response.ok) throw new Error(`Sylphyy respondió HTTP ${response.status}. No se pudo obtener el video de TikTok.`);
  let data;
  try { data = await response.json(); } catch { throw new Error('Sylphyy no devolvió JSON válido.'); }
  // play es el video sin marca de agua en la respuesta de este endpoint.
  const url = [data?.result?.play, data?.result?.hdplay].find(value => typeof value === 'string' && value.trim());
  if (data?.status !== true || !url) throw new Error('Sylphyy no devolvió un video descargable de TikTok.');
  return { url, title: String(data.result.title || 'TikTok').replace(/[\x00-\x1f<>:"/\\|?*]/g, '').slice(0, 100) || 'TikTok' };
}

export async function executeTiktok(ctx) {
  if (!ctx.args[0]) return ctx.reply('Usa #tiktok seguido del enlace del video. Ejemplo: #tiktok https://vt.tiktok.com/ZSsW8t1Bo/');
  let url;
  try { url = tiktokUrl(ctx.args[0]); } catch (error) { return ctx.reply(error.message); }
  await ctx.reply('Preparando video de TikTok…');
  const deps = { requestTiktok, downloadFile, withTempJob, runFFmpeg, ...ctx.services?.tiktok };
  await deps.withTempJob('download', async directory => {
    const input = join(directory, 'original'), output = join(directory, 'tiktok.mp4');
    const prepare = async result => {
      ctx.setStage('descarga de TikTok');
      await deps.downloadFile(result.url, input);
      ctx.setStage('preparación de TikTok');
      await deps.runFFmpeg(['-y', '-i', input, '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy', '-movflags', '+faststart', output]);
      if ((await stat(output)).size > config.downloads.maxMB * 1024 * 1024) throw new Error('El video supera downloads.maxMB.');
    };
    ctx.setStage('consulta a APIs de TikTok');
    const result = await deps.requestTiktok(url, { prepare });
    ctx.setStage('envío de TikTok');
    await ctx.socket.sendMessage(ctx.jid, {
      video: { url: output }, mimetype: 'video/mp4', caption: result.title, fileName: `${result.title}.mp4`
    }, { quoted: ctx.quoteCopy() });
  });
}
