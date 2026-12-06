import test from 'node:test';
import assert from 'node:assert/strict';
import { access, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { xUrl, requestX, executeX } from '../src/x.js';
import { withTempJob } from '../src/cleanup.js';
import { runFFmpeg } from '../src/media.js';
import { loadCommands } from '../src/command-loader.js';

const link = 'https://x.com/Jopismo2/status/2112579127983448309/video/1?a=test&s=19';

test('X acepta formatos sin status redundante y distingue fallos de esquema y del proveedor', async () => {
  const request = data => requestX(link, { fetchImpl: async () => ({ ok: true, json: async () => data }) });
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
  const result = await requestX(link, { apiKey: 'secret', fetchImpl: async (url, options) => {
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
  ]) await assert.rejects(requestX(link, { fetchImpl: async () => response }));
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
        services: { x: { requestX: async () => ({ url: 'mock', title: 'Video' }), downloadFile: async (_, target) => {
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
