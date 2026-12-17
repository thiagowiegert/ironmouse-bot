import config from '../config.js';
import { tryApis } from './api-pool.js';
import { join } from 'node:path';
import { stat } from 'node:fs/promises';
import { downloadFile } from './youtube.js';
import { withTempJob } from './cleanup.js';
import { runFFmpeg } from './media.js';
import { runYtDlp } from './ytdlp.js';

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

export async function requestTiktok(value, { apiKey = config.sylphyyApiKey, nexusApiKey = config.nexusApiKey, neoxrApiKey = config.neoxrApiKey, fetchImpl = fetch, prepare = async () => {}, random = Math.random } = {}) {
  const source = tiktokUrl(value);
  const providers = [];
  if (apiKey?.trim()) providers.push('sylphyy');
  if (nexusApiKey?.trim()) providers.push('nexus');
  if (neoxrApiKey?.trim()) providers.push('neoxr');
  providers.push('ytdlp');
  return tryApis(providers, async provider => {
    const result = provider === 'ytdlp' ? await runYtDlp(source) : provider === 'neoxr' ? await requestNeoxr(source, { apiKey: neoxrApiKey, fetchImpl }) : provider === 'nexus'
      ? await requestNexus(source, { apiKey: nexusApiKey, fetchImpl })
      : await requestSylphyy(source, { apiKey, fetchImpl });
    await prepare(result);
    return result;
  }, random);
}

async function requestNeoxr(source, { apiKey, fetchImpl }) {
  const endpoint = new URL('https://api.neoxr.eu/api/tiktok');
  endpoint.searchParams.set('url', source); endpoint.searchParams.set('apikey', apiKey);
  const response = await fetchImpl(endpoint, { redirect: 'error', signal: AbortSignal.timeout(config.downloads.timeoutMs) });
  if (!response.ok) throw new Error(`Neoxr respondió HTTP ${response.status}.`);
  const data = await response.json().catch(() => { throw new Error('Neoxr no devolvió JSON válido.'); });
  const url = data?.data?.video;
  try { const parsed = new URL(url); if (data?.status !== true || parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) throw new Error(); } catch { throw new Error('Neoxr no devolvió un video descargable de TikTok.'); }
  return { url, title: String(data.data.caption || 'TikTok').replace(/[\x00-\x1f<>:"/\\|?*]/g, '').slice(0, 100) || 'TikTok' };
}

async function requestNexus(source, { apiKey, fetchImpl }) {
  const response = await fetchImpl('https://panel.apinexus.fun/api/tiktok/descargar', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
    body: JSON.stringify({ url: source }), redirect: 'error',
    signal: AbortSignal.timeout(config.downloads.timeoutMs)
  });
  if (!response.ok) throw new Error(`API Nexus respondió HTTP ${response.status}. No se pudo obtener el video de TikTok.`);
  let data;
  try { data = await response.json(); } catch { throw new Error('API Nexus no devolvió JSON válido.'); }
  if (data?.success !== true || typeof data.data?.videoUrl !== 'string') throw new Error('API Nexus no devolvió un video descargable de TikTok.');
  let url;
  try { url = new URL(data.data.videoUrl); } catch { throw new Error('API Nexus devolvió un enlace inválido.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) throw new Error('API Nexus devolvió un destino no permitido.');
  return { url: url.href, title: String(data.data.titulo || 'TikTok').replace(/[\x00-\x1f<>:"/\\|?*]/g, '').slice(0, 100) || 'TikTok' };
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
    const result = await deps.requestTiktok(url, { prepare, random: deps.random });
    ctx.setStage('envío de TikTok');
    await ctx.socket.sendMessage(ctx.jid, {
      video: { url: output }, mimetype: 'video/mp4', caption: result.title, fileName: `${result.title}.mp4`
    }, { quoted: ctx.quoteCopy() });
  });
}

