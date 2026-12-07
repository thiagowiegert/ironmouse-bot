import test from 'node:test';
import assert from 'node:assert/strict';
import { access, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { xUrl, requestX, executeX } from '../src/x.js';
import { withTempJob } from '../src/cleanup.js';
import { runFFmpeg } from '../src/media.js';
import { loadCommands } from '../src/command-loader.js';

const link = 'https://x.com/Jopismo2/status/2112579127983448309/video/1?a=test&s=19';

test('Nexus X usa POST, su propia clave y prioriza HD sobre SD', async () => {
  for (const hd of ['https://video.twimg.com/hd.mp4', null, 'file:///private']) {
    const result = await requestX(link, { apiKey: '', nexusApiKey: 'n-secret', fetchImpl: async (url, options) => {
      assert.equal(url, 'https://panel.apinexus.fun/api/twitter/descargar');
      assert.equal(options.method, 'POST');
      assert.equal(options.redirect, 'error');
      assert.deepEqual(options.headers, { 'Content-Type': 'application/json', 'x-api-key': 'n-secret' });
      assert.deepEqual(JSON.parse(options.body), { url: link });
      return { ok: true, json: async () => ({ success: true, data: { titulo: 'Video', hd, sd: 'https://video.twimg.com/sd.mp4' } }) };
    } });
    assert.equal(result.url, hd?.startsWith('https:') ? hd : 'https://video.twimg.com/sd.mp4');
  }
});

test('X sortea APIs y cambia una vez ante fallo de descarga o preparación', async () => {
  for (const random of [() => 0, () => 0.99]) {
    const hosts = []; let prepares = 0;
    await requestX(link, { apiKey: 's', nexusApiKey: 'n', random, fetchImpl: async (value, options) => {
      const url = new URL(value); hosts.push(url.hostname);
      const nexus = url.hostname === 'panel.apinexus.fun';
      assert.equal(nexus ? options.headers['x-api-key'] : options.headers['X-API-Key'], nexus ? 'n' : 's');
      return { ok: true, json: async () => nexus
        ? { success: true, data: { hd: 'https://cdn.example/a.mp4' } }
        : { status: true, result: { formats: [{ ext: 'mp4', url: 'https://cdn.example/a.mp4' }] } } };
    }, prepare: async () => { if (++prepares === 1) throw new Error('archivo inválido'); } });
    assert.deepEqual(hosts, random() === 0 ? ['panel.apinexus.fun', 'sylphyy.xyz'] : ['sylphyy.xyz', 'panel.apinexus.fun']);
    assert.equal(prepares, 2);
  }
});

test('X conserva aviso sin video tras agotar APIs y rechaza fallos de Nexus', async () => {
  for (const response of [
    { ok: false, status: 429 },
    { ok: true, json: async () => { throw new Error('invalid'); } },
    ...[{ success: false }, { success: true, data: {} }, { success: true, data: { hd: 'file:///private', sd: 'http://cdn.example/a' } }]
      .map(data => ({ ok: true, json: async () => data }))
  ]) {
    for (const random of [() => 0, () => 0.99]) {
      let count = 0;
      await assert.rejects(requestX(link, { apiKey: 's', nexusApiKey: 'n', random, fetchImpl: async value => {
        count++;
        return new URL(value).hostname === 'panel.apinexus.fun' ? response : { ok: true, json: async () => ({ status: true, result: { status: 'error', shellResp: 'No video could be found in this tweet' } }) };
      } }), { code: 'X_VIDEO_NOT_FOUND' });
      assert.equal(count, 2);
    }
  }
});

test('X acepta formatos sin status redundante y distingue fallos de esquema y del proveedor', async () => {
  const request = data => requestX(link, { nexusApiKey: '', fetchImpl: async () => ({ ok: true, json: async () => data }) });
  const formats = [{ ext: 'mp4', url: 'https://video.twimg.com/video.mp4' }];
  assert.equal((await request({ status: true, result: { formats } })).url, formats[0].url);
  await assert.rejects(request({ status: false, result: { formats } }), /fallo en la consulta/);
  await assert.rejects(request({ status: true, result: { status: 'error', formats } }), /extractor.*fallo/);
  await assert.rejects(request({ status: true, result: {} }), /lista de formatos/);
  await assert.rejects(request({ status: true, result: { formats: [] } }), /formato MP4/);
});
test('X acepta publicaciones de X y Twitter y rechaza perfiles y dominios falsos', () => {
  for (const url of [link, 'https://twitter.com/user/status/123', 'https://mobile.twitter.com/i/web/status/123']) assert.equal(xUrl(url), url);
  for (const url of ['https://x.com.evil.test/user/status/123', 'file:///video', 'https://x.com/user', 'https://user:pass@x.com/user/status/123']) assert.throws(() => xUrl(url));
});

test('X selecciona el MP4 de mayor resolución aunque el resultado indique m3u8', async () => {
  const formats = [
    { ext: 'mp4', url: 'https://video.twimg.com/360.mp4', width: 640, height: 360 },
    { ext: 'm3u8', url: 'https://video.twimg.com/stream.m3u8', width: 3840, height: 2160 },
    { ext: 'mp4', url: 'https://video.twimg.com/720.mp4', resolution: '1280x720' },
    null,
    { ext: 'mp4', url: 'file:///private', width: 8000, height: 8000 },
    { ext: 'mp4', url: 'https://video.twimg.com/270.mp4', width: 480, height: 270 }
  ];
  const result = await requestX(link, { nexusApiKey: '', apiKey: 'secret', fetchImpl: async (url, options) => {
    assert.equal(url.origin + url.pathname, 'https://sylphyy.xyz/download/x');
    assert.equal(url.searchParams.get('url'), link);
    assert.ok(!url.href.includes('secret'));
    assert.equal(options.headers['X-API-Key'], 'secret');
    return { ok: true, json: async () => ({ status: true, result: { status: 'success', ext: 'm3u8', formats, title: 'Video' } }) };
  } });
  assert.equal(result.url, 'https://video.twimg.com/720.mp4');
  for (const response of [
    { ok: false, status: 429 },
    { ok: true, json: async () => { throw new Error('invalid'); } },
    ...[{ status: false }, { status: true, result: { status: 'error', formats } },
      { status: true, result: { status: 'success', formats: [] } },
      { status: true, result: { status: 'success', formats: [formats[1]] } }]
      .map(data => ({ ok: true, json: async () => data }))
  ]) await assert.rejects(requestX(link, { nexusApiKey: '', fetchImpl: async () => response }));
});

test('X está cargado, aparece en el menú y valida entradas antes de consultar', async () => {
  const { commands } = await loadCommands();
  assert.ok(commands.get('x').media);
  await commands.get('menu').execute({ reply: async text => assert.match(text, /\*#x\*/) });
  for (const args of [[], ['https://example.com/']]) {
    const replies = [];
    await commands.get('x').execute({ args, reply: async text => replies.push(text) });
    assert.equal(replies.length, 1);
    assert.match(replies[0], /X|#x/);
  }
});

test('X envía MP4 y limpia temporales también ante errores de envío o descarga', async () => {
  await withTempJob('download', async directory => {
    const fixture = join(directory, 'fixture.mp4');
    await runFFmpeg(['-f', 'lavfi', '-i', 'color=c=red:s=64x64:r=15', '-t', '0.4', '-c:v', 'libx264', fixture]);
    for (const failure of ['', 'envío', 'descarga']) {
      let input, sentPath;
      const ctx = {
        args: [link], jid: 'test', reply: async () => {}, setStage: () => {}, quoteCopy: () => ({ key: { id: 'quoted' } }),
        services: { x: { requestX: async (_, { prepare }) => { const result = { url: 'mock', title: 'Video' }; await prepare(result); return result; }, downloadFile: async (_, target) => {
          input = target;
          await copyFile(fixture, target);
          if (failure === 'descarga') throw new Error('descarga simulada');
        } } },
        socket: { sendMessage: async (_, body, options) => {
          sentPath = body.video.url;
          await access(sentPath);
          assert.equal(body.mimetype, 'video/mp4');
          assert.equal(options.quoted.key.id, 'quoted');
          if (failure === 'envío') throw new Error('envío simulado');
        } }
      };
      if (failure) await assert.rejects(executeX(ctx), new RegExp(failure));
      else { await executeX(ctx); assert.ok(sentPath); }
      assert.ok(input);
      await assert.rejects(access(input), { code: 'ENOENT' });
      if (sentPath) await assert.rejects(access(sentPath), { code: 'ENOENT' });
    }
  });
});
