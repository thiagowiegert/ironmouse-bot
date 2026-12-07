import test from 'node:test';
import assert from 'node:assert/strict';
import { access, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tiktokUrl, requestTiktok, executeTiktok } from '../src/tiktok.js';
import { withTempJob } from '../src/cleanup.js';
import { runFFmpeg } from '../src/media.js';
import { loadCommands } from '../src/command-loader.js';

const link = 'https://vt.tiktok.com/ZSsW8t1Bo/';

test('TikTok sortea Nexus y Sylphyy, aísla claves y cambia tras fallos de preparación', async () => {
  for (const random of [() => 0, () => 0.99]) {
    const hosts = []; let prepared = 0;
    await requestTiktok(link, {  apiKey: 's-key', nexusApiKey: 'n-key', random,
      fetchImpl: async (value, options) => {
        const url = new URL(value); hosts.push(url.hostname);
        assert.equal(options.redirect, 'error');
        if (url.hostname === 'panel.apinexus.fun') {
          assert.equal(url.pathname, '/api/tiktok/descargar');
          assert.equal(options.method, 'POST');
          assert.deepEqual(options.headers, { 'Content-Type': 'application/json', 'x-api-key': 'n-key' });
          assert.deepEqual(JSON.parse(options.body), { url: link });
          return { ok: true, json: async () => ({ success: true, data: { titulo: 'Nexus', videoUrl: 'https://cdn.example/video.mp4' } }) };
        }
        assert.deepEqual(options.headers, { 'X-API-Key': 's-key' });
        return { ok: true, json: async () => ({ status: true, result: { play: 'https://cdn.example/video.mp4' } }) };
      },
      prepare: async () => { if (++prepared === 1) throw new Error('Descarga o preparación fallida'); }
    });
    assert.deepEqual(hosts, random() === 0 ? ['panel.apinexus.fun', 'sylphyy.xyz'] : ['sylphyy.xyz', 'panel.apinexus.fun']);
    assert.equal(prepared, 2);
  }
});

test('TikTok rechaza errores Nexus y pasa a Sylphyy una sola vez', async () => {
  for (const response of [
    ...[401, 403, 429].map(status => ({ ok: false, status })),
    { ok: true, json: async () => { throw new Error('JSON'); } },
    ...[undefined, 'file:///video', 'https://user:pass@cdn.example/a', 'http://cdn.example/a']
      .map(videoUrl => ({ ok: true, json: async () => ({ success: true, data: { videoUrl } }) }))
  ]) {
    let calls = 0;
    const result = await requestTiktok(link, {  apiKey: 's', nexusApiKey: 'n', random: () => 0, fetchImpl: async () => {
      calls++;
      return calls === 1 ? response : { ok: true, json: async () => ({ status: true, result: { play: 'https://cdn.example/a.mp4' } }) };
    } });
    assert.equal(calls, 2); assert.equal(result.url, 'https://cdn.example/a.mp4');
  }
  let calls = 0;
  await requestTiktok(link, {  apiKey: '', nexusApiKey: 'n', fetchImpl: async value => {
    calls++; assert.equal(new URL(value).hostname, 'panel.apinexus.fun');
    return { ok: true, json: async () => ({ success: true, data: { videoUrl: 'https://cdn.example/a.mp4' } }) };
  } });
  assert.equal(calls, 1);
  await assert.rejects(requestTiktok(link, {  apiKey: '', nexusApiKey: '', fetchImpl: async () => assert.fail() }), /Configura/);
});

test('TikTok acepta enlaces cortos y de videos y rechaza otros destinos', () => {
  for (const url of [link, 'https://vm.tiktok.com/abc/', 'https://www.tiktok.com/@user/video/7655277426997497101']) assert.equal(tiktokUrl(url), url);
  for (const url of ['https://tiktok.com.evil.test/video/123', 'file:///video', 'https://www.tiktok.com/@user', 'https://user:pass@vt.tiktok.com/abc/']) assert.throws(() => tiktokUrl(url));
});

test('TikTok consulta el endpoint y usa play o hdplay, sin exponer la clave', async () => {
  for (const field of ['play', 'hdplay']) {
    const result = await requestTiktok(link, {  apiKey: 'secret', nexusApiKey: '', fetchImpl: async (url, options) => {
      assert.equal(url.origin + url.pathname, 'https://sylphyy.xyz/download/tiktok');
      assert.equal(url.searchParams.get('url'), link);
      assert.ok(!url.href.includes('secret'));
      assert.equal(options.headers['X-API-Key'], 'secret');
      return { ok: true, json: async () => ({ status: true, result: { [field]: 'https://cdn.example/video.mp4', title: 'Video' } }) };
    } });
    assert.equal(result.url, 'https://cdn.example/video.mp4');
  }
  for (const response of [
    { ok: false, status: 429 },
    { ok: true, json: async () => { throw new Error('invalid'); } },
    { ok: true, json: async () => ({ status: false }) },
    { ok: true, json: async () => ({ status: true, result: { music: 'audio' } }) }
  ]) await assert.rejects(requestTiktok(link, { 
    fetchImpl: async () => response,
    prepare: async () => { throw new Error('Preparación fallida'); }
  }));
});

test('TikTok se registra y ofrece ayuda sin consultar la API ante entrada inválida', async () => {
  const { commands } = await loadCommands();
  assert.ok(commands.get('tiktok').media);
  for (const args of [[], ['https://example.com/']]) {
    const replies = [];
    await commands.get('tiktok').execute({ args, reply: async text => replies.push(text) });
    assert.equal(replies.length, 1);
    assert.match(replies[0], /tiktok/i);
  }
});

test('TikTok envía video y limpia temporales al terminar o fallar el envío', async () => {
  await withTempJob('download', async directory => {
    const fixture = join(directory, 'fixture.mp4');
    await runFFmpeg(['-f', 'lavfi', '-i', 'color=c=red:s=64x64:r=15', '-t', '0.4', '-c:v', 'libx264', fixture]);
    for (const fail of [false, true]) {
      let sentPath;
      const ctx = {
        args: [link], jid: 'test', reply: async () => {}, setStage: () => {}, quoteCopy: () => ({ key: { id: 'quoted' } }),
        services: { tiktok: { requestTiktok: async (_, { prepare }) => { const result = { url: 'mock', title: 'TikTok' }; await prepare(result); return result; }, downloadFile: async (_, target) => copyFile(fixture, target) } },
        socket: { sendMessage: async (jid, body, options) => {
          sentPath = body.video.url;
          await access(sentPath);
          assert.equal(body.mimetype, 'video/mp4');
          assert.equal(options.quoted.key.id, 'quoted');
          if (fail) throw new Error('envío simulado');
        } }
      };
      if (fail) await assert.rejects(executeTiktok(ctx), /envío simulado/);
      else await executeTiktok(ctx);
      assert.ok(sentPath);
      await assert.rejects(access(sentPath), { code: 'ENOENT' });
    }
  });
});
