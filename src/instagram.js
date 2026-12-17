import config from '../config.js';
import { tryApis } from './api-pool.js';
import { join } from 'node:path';
import { stat } from 'node:fs/promises';
import sharp from 'sharp';
import { downloadFile } from './youtube.js';
import { withTempJob } from './cleanup.js';
import { runFFmpeg } from './media.js';
import { runYtDlp } from './ytdlp.js';

export function instagramUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Usa un enlace válido de Instagram.'); }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port ||
      !['instagram.com', 'www.instagram.com', 'm.instagram.com'].includes(url.hostname)) {
    throw new Error('Usa un enlace válido de Instagram.');
  }
  if (!/^\/(?:p|reel|reels|tv)\/[\w-]+\/?$/.test(url.pathname)) {
    throw new Error('El enlace debe apuntar a una publicación o reel de Instagram.');
  }
  url.protocol = 'https:';
  url.hash = '';
  return url.href;
}

export async function requestInstagram(value, { apiKey = config.sylphyyApiKey, neoxrApiKey = config.neoxrApiKey, fetchImpl = fetch, random = Math.random, prepare = async () => {} } = {}) {
  const source = instagramUrl(value);
  const providers = [];
  if (apiKey?.trim()) providers.push('sylphyy');
  if (neoxrApiKey?.trim()) providers.push('neoxr');
  providers.push('ytdlp');
  return tryApis(providers, async provider => {
    const files = provider === 'ytdlp' ? [ (await runYtDlp(source)).url ] : provider === 'neoxr' ? await requestNeoxr(source, { apiKey: neoxrApiKey, fetchImpl }) : await requestProvider(source, { apiKey, fetchImpl });
    await prepare(files, provider);
    return files;
  }, random);
}

async function requestNeoxr(source, { apiKey, fetchImpl }) {
  const endpoint = new URL('https://api.neoxr.eu/api/ig');
  endpoint.searchParams.set('url', source); endpoint.searchParams.set('apikey', apiKey);
  const response = await fetchImpl(endpoint, { redirect: 'error', signal: AbortSignal.timeout(config.downloads.timeoutMs) });
  if (!response.ok) throw new Error(`Neoxr respondió HTTP ${response.status}.`);
  const data = await response.json().catch(() => { throw new Error('Neoxr no devolvió JSON válido.'); });
  const files = Array.isArray(data?.data) ? data.data.map(item => item?.url) : [];
  if (data?.status !== true || !files.length || files.some(value => { try { const u = new URL(value); return typeof value !== 'string' || u.protocol !== 'https:' || u.username || u.password || u.port; } catch { return true; } })) throw new Error('Neoxr no devolvió archivos descargables de Instagram.');
  return files;
}

async function requestProvider(value, { apiKey, fetchImpl }) {
  const name = 'Sylphyy';
  const endpoint = new URL('https://sylphyy.xyz/download/instagram');
  endpoint.searchParams.set('url', instagramUrl(value));
  const response = await fetchImpl(endpoint, {
    headers: apiKey?.trim() ? { 'X-API-Key': apiKey } : {},
    redirect: 'error', signal: AbortSignal.timeout(config.downloads.timeoutMs)
  });
  if (!response.ok) throw new Error(`${name} respondió HTTP ${response.status}. No se pudo obtener la publicación de Instagram.`);
  let data;
  try { data = await response.json(); } catch { throw new Error(`${name} no devolvió JSON válido.`); }
  const files = data?.result;
  if (data?.status !== true || !Array.isArray(files) || !files.length ||
      !files.every(value => {
        try {
          const url = new URL(value);
          return typeof value === 'string' && url.protocol === 'https:' && !url.username && !url.password && !url.port;
        } catch { return false; }
      })) throw new Error(`${name} no devolvió archivos descargables de Instagram.`);
  return files;
}

export async function executeInstagram(ctx) {
  if (!ctx.args[0]) return ctx.reply('Usa #instagram seguido del enlace. Ejemplo: #instagram https://www.instagram.com/reel/DZd0irxOvOW/');
  let url;
  try { url = instagramUrl(ctx.args[0]); } catch (error) { return ctx.reply(error.message); }
  await ctx.reply('Preparando archivos de Instagram…');
  const deps = { requestInstagram, downloadFile, withTempJob, runFFmpeg, ...ctx.services?.instagram };
  ctx.setStage('consulta a APIs de Instagram');
  await deps.withTempJob('download', async directory => {
    let prepared = [];
    const prepare = async (urls, provider = 'instagram') => {
    prepared = [];
    for (const [index, mediaUrl] of urls.entries()) {
      const input = join(directory, `${provider}-${index}-original`);
      ctx.setStage(`descarga de Instagram ${index + 1}/${urls.length}`);
      await deps.downloadFile(mediaUrl, input);
      ctx.setStage('preparación de Instagram');
      // Los enlaces con token no indican el tipo: inspeccionar el archivo real.
      const metadata = await sharp(input, { limitInputPixels: 40000000 }).metadata().catch(() => null);
      const isImage = Boolean(metadata);
      const output = join(directory, `${provider}-${index}.${isImage ? 'jpg' : 'mp4'}`);
      if (isImage) await sharp(input, { limitInputPixels: 40000000 }).rotate().jpeg({ quality: 90 }).toFile(output);
      else await deps.runFFmpeg(['-i', input, '-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy', '-movflags', '+faststart', output]);
      if ((await stat(output)).size > config.downloads.maxMB * 1024 * 1024) throw new Error('El archivo supera downloads.maxMB.');
      prepared.push({ output, isImage });
    }
    };
    await deps.requestInstagram(url, { prepare, random: deps.random });
    // Enviar solo después de preparar todo: un cambio de API no duplica el carrusel.
    for (const [index, { output, isImage }] of prepared.entries()) {
      ctx.setStage(`envío de Instagram ${index + 1}/${prepared.length}`);
      await ctx.socket.sendMessage(ctx.jid, {
        [isImage ? 'image' : 'video']: { url: output },
        mimetype: isImage ? 'image/jpeg' : 'video/mp4',
        caption: `Instagram · ${index + 1}/${prepared.length}`
      }, { quoted: ctx.quoteCopy() });
    }
  });
}

