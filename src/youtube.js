import config from '../config.js';
import { tryApis } from './api-pool.js';
import { join } from 'node:path';
import { createWriteStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { withTempJob } from './cleanup.js';
import { runFFmpeg } from './media.js';
import { runYtDlp } from './ytdlp.js';

export function youtubeUrl(value) {
  let url;
  try { url = new URL(value); } catch { throw new Error('Usa un enlace válido de YouTube.'); }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port ||
      !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be'].includes(url.hostname)) {
    throw new Error('Usa un enlace válido de YouTube.');
  }
  const id = url.hostname === 'youtu.be' ? url.pathname.slice(1) :
    url.pathname === '/watch' ? url.searchParams.get('v') : /^\/(?:shorts|live|embed)\/([^/]+)\/?$/.exec(url.pathname)?.[1];
  if (!/^[\w-]{11}$/.test(id || '')) throw new Error('El enlace debe apuntar a un video de YouTube.');
  return `https://www.youtube.com/watch?v=${id}`;
}

export async function requestDownload(url, mode, { apiKey = config.sylphyyApiKey, nexusApiKey = config.nexusApiKey, neoxrApiKey = config.neoxrApiKey, fetchImpl = fetch, provider = 'sylphyy' } = {}) {
  if (!['audio', 'video'].includes(mode)) throw new Error('Modo de descarga inválido.');
  if (provider === 'nexus' && mode === 'audio') return requestNexusAudio(url, { apiKey: nexusApiKey, fetchImpl });
  if (provider === 'neoxr') return requestNeoxr(url, mode, { apiKey: neoxrApiKey, fetchImpl });
  if (provider === 'ytdlp') return runYtDlp(url, { audio: mode === 'audio' });
  if (provider !== 'sylphyy') throw new Error('API incompatible con este comando de YouTube.');
  if (!apiKey.trim()) throw new Error('Falta sylphyyApiKey en config.js.');
  const endpoint = new URL('https://sylphyy.xyz/download/ytdl');
  endpoint.searchParams.set('url', youtubeUrl(url));
  endpoint.searchParams.set('mode', mode);
  // Sylphyy usa 128 por defecto incluso en modo video, y devuelve un MP3.
  const quality = mode === 'video' ? String(config.downloads.videoQuality || '1080') : '320';
  if (mode === 'video' && !['144', '240', '360', '480', '720', '1080'].includes(quality)) throw new Error('downloads.videoQuality debe ser 144, 240, 360, 480, 720 o 1080.');
  endpoint.searchParams.set('q', quality);
  const response = await fetchImpl(endpoint, {
    headers: { 'X-API-Key': apiKey }, redirect: 'error', signal: AbortSignal.timeout(config.downloads.timeoutMs)
  });
  if (!response.ok) throw new Error(`Sylphyy respondió HTTP ${response.status}. Revisa la clave y la cuota en su panel.`);
  let data;
  try { data = await response.json(); } catch { throw new Error('Sylphyy no devolvió JSON válido.'); }
  if (data?.status !== true || typeof data.result?.dl_url !== 'string' || !data.result.dl_url.trim()) throw new Error('Sylphyy no devolvió un enlace de descarga.');
  return { url: data.result.dl_url, title: String(data.result.title || 'YouTube').replace(/[\x00-\x1f<>:"/\\|?*]/g, '').slice(0, 100) || 'YouTube' };
}

export async function requestNeoxr(value, mode, { apiKey = config.neoxrApiKey, fetchImpl = fetch } = {}) {
  const source = youtubeUrl(value);
  if (!apiKey?.trim()) throw new Error('Falta neoxrApiKey en config.js.');
  const endpoint = new URL('https://api.neoxr.eu/api/youtube');
  endpoint.searchParams.set('url', source);
  endpoint.searchParams.set('type', mode === 'video' ? 'video' : 'audio');
  endpoint.searchParams.set('quality', mode === 'video' ? `${config.downloads.videoQuality || '720'}p` : '128kbps');
  endpoint.searchParams.set('apikey', apiKey);
  let response;
  try {
    response = await fetchImpl(endpoint, { redirect: 'error', signal: AbortSignal.timeout(config.downloads.timeoutMs) });
  } catch {
    // Los errores de red pueden incluir la URL con la clave: no conservar la causa.
    throw new Error('No se pudo conectar con Neoxr.');
  }
  if (!response.ok) throw new Error(`Neoxr respondió HTTP ${response.status}.`);
  let data;
  try { data = await response.json(); } catch { throw new Error('Neoxr no devolvió JSON válido.'); }
  if (data?.status !== true || typeof data.data?.url !== 'string') throw new Error('Neoxr no devolvió un audio descargable.');
  let url;
  try { url = new URL(data.data.url); } catch { throw new Error('Neoxr devolvió un enlace inválido.'); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) throw new Error('Neoxr devolvió un destino no permitido.');
  return { url: url.href, title: String(data.title || 'YouTube').replace(/[\x00-\x1f<>:"/\\|?*]/g, '').slice(0, 100) || 'YouTube' };
}

export async function requestNeoxrAudio(value, options = {}) {
  return requestNeoxr(value, 'audio', options);
}

export async function requestNexusAudio(value, { apiKey = config.nexusApiKey, fetchImpl = fetch } = {}) {
  const source = youtubeUrl(value);
  if (!apiKey?.trim()) throw new Error('Falta nexusApiKey en config.js para usar API Nexus.');
  const response = await fetchImpl('https://panel.apinexus.fun/api/youtube/mp3', {
    method: 'POST', headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey },
    body: JSON.stringify({ url: source }), redirect: 'error',
    signal: AbortSignal.timeout(config.downloads.timeoutMs)
  });
  if (!response.ok) throw new Error(`API Nexus respondió HTTP ${response.status}.`);
  let data;
  try { data = await response.json(); } catch { throw new Error('API Nexus no devolvió JSON válido.'); }
  if (data?.success !== true || typeof data.data?.audio !== 'string') throw new Error('API Nexus no devolvió un audio descargable.');
  let url;
  try { url = new URL(data.data.audio); } catch { throw new Error('API Nexus devolvió un enlace inválido.'); }
  // El CDN también sirve por HTTPS aunque la API devuelva enlaces HTTP.
  if (url.protocol === 'http:' && url.hostname === 'api.apinexus.fun') url.protocol = 'https:';
  if (url.protocol !== 'https:' || url.username || url.password || url.port) throw new Error('API Nexus devolvió un destino no permitido.');
  return { url: url.href, title: String(data.data.titulo || 'YouTube').replace(/[\x00-\x1f<>:"/\\|?*]/g, '').slice(0, 100) || 'YouTube' };
}

// Solo se permiten destinos públicos HTTPS, incluidos los de las redirecciones.
async function publicUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || isIP(url.hostname) || url.hostname === 'localhost') throw new Error('Destino de descarga no permitido.');
  const addresses = await lookup(url.hostname, { all: true });
  if (!addresses.length || addresses.some(({ address }) => {
    if (address.includes(':')) return !/^2[0-9a-f]{3}:/i.test(address);
    const [a, b] = address.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
  })) throw new Error('Destino de descarga no público.');
  return url;
}
export async function downloadFile(value, target) {
  const limit = config.downloads.maxMB * 1024 * 1024;
  if (!Number.isFinite(limit) || limit <= 0) throw new Error('downloads.maxMB debe ser mayor que cero.');
  const signal = AbortSignal.timeout(config.downloads.timeoutMs);
  for (let redirects = 0; redirects <= 5; redirects++) {
    const url = await publicUrl(value);
    const response = await fetch(url, { redirect: 'manual', signal });
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      await response.body?.cancel();
      const location = response.headers.get('location');
      if (!location) throw new Error('Redirección de descarga sin destino.');
      value = new URL(location, url).href; continue;
    }
    if (!response.ok || !response.body || Number(response.headers.get('content-length')) > limit) {
      await response.body?.cancel(); throw new Error(`Descarga rechazada: HTTP ${response.status} o archivo mayor que ${config.downloads.maxMB} MB.`);
    }
    let bytes = 0;
    await pipeline(Readable.fromWeb(response.body), new Transform({ transform(chunk, encoding, done) {
      bytes += chunk.length;
      done(bytes > limit ? new Error(`Descarga mayor que ${config.downloads.maxMB} MB.`) : null, chunk);
    } }), createWriteStream(target), { signal });
    return;
  }
  throw new Error('Demasiadas redirecciones de descarga.');
}

export async function executeYoutube(ctx, mode) {
  if (!ctx.args[0]) return ctx.reply(`Usa #${ctx.command} seguido del enlace del video de YouTube.`);
  let url;
  try { url = youtubeUrl(ctx.args[0]); } catch (error) { return ctx.reply(error.message); }
  await ctx.reply(mode === 'audio' ? 'Preparando audio de YouTube…' : 'Preparando video de YouTube…');
  const deps = { requestDownload, downloadFile, runFFmpeg, withTempJob, ...ctx.services?.youtube };
  await deps.withTempJob('download', async directory => {
    const providers = [];
    if (config.sylphyyApiKey?.trim()) providers.push('sylphyy');
    if (mode === 'audio' && config.nexusApiKey?.trim()) providers.push('nexus');
    if (mode === 'audio' && config.neoxrApiKey?.trim()) providers.push('neoxr');
    if (mode === 'video' && config.neoxrApiKey?.trim()) providers.push('neoxr');
    providers.push('ytdlp');
    const { result, output } = await tryApis(providers, async provider => {
    ctx.setStage(`consulta a ${provider}`);
    const result = await deps.requestDownload(url, mode, { provider });
    const input = join(directory, `original-${provider}`);
    const output = join(directory, `${provider}.${mode === 'audio' ? 'mp3' : 'mp4'}`);
    ctx.setStage('descarga de YouTube');
    await deps.downloadFile(result.url, input);
    ctx.setStage('conversión de YouTube');
    // No confiar en result.type: algunos resultados indican video y enlazan un MP3.
    try {
    await deps.runFFmpeg(['-i', input, ...(mode === 'audio'
      ? ['-map', '0:a:0', '-vn', '-c:a', 'libmp3lame', '-b:a', '320k']
      : ['-map', '0:v:0', '-map', '0:a:0?', '-c', 'copy', '-movflags', '+faststart']), output]);
    } catch (cause) {
      if (mode === 'video' && /Stream map '0:v:0' matches no streams/.test(cause.stderr || cause.message || '')) {
        throw Object.assign(new Error('Sylphyy devolvió un archivo sin pista de video aunque se solicitó MP4.', { cause }), { code: 'YOUTUBE_VIDEO_MISSING' });
      }
      throw cause;
    }
    if ((await stat(output)).size > config.downloads.maxMB * 1024 * 1024) throw new Error('El archivo convertido supera downloads.maxMB.');
    return { result, output };
    }, deps.random);
    ctx.setStage('envío de YouTube');
    await ctx.socket.sendMessage(ctx.jid, mode === 'audio'
      ? { audio: { url: output }, mimetype: 'audio/mpeg', fileName: `${result.title}.mp3` }
      : { video: { url: output }, mimetype: 'video/mp4', caption: result.title, fileName: `${result.title}.mp4` }, { quoted: ctx.quoteCopy() });
  });
}
