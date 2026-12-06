import test from 'node:test';
import assert from 'node:assert/strict';
import { access, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tiktokUrl, requestTiktok, executeTiktok } from '../src/tiktok.js';
import { withTempJob } from '../src/cleanup.js';
import { runFFmpeg } from '../src/media.js';
import { loadCommands } from '../src/command-loader.js';

const link = 'https://vt.tiktok.com/ZSsW8t1Bo/';

test('TikTok sortea la primera API y prueba la otra si falla la descarga', async () => {
  for (const random of [() => 0, () => 0.99]) {
    const attempts = [];
    let requests = 0;
    const result = await requestTiktok(link, {
      random, apiKey: 'secret',
      fetchImpl: async (url, options) => {
        requests++;
        assert.equal(url.hostname, 'sylphyy.xyz');
        assert.equal(options.headers['X-API-Key'], 'secret');
        return { ok: true, json: async () => ({ status: true, result: { play: 'https://cdn.example/video.mp4' } }) };
      },
      prepare: async result => {
        const url = new URL(result.url);
        attempts.push(url.hostname);
        assert.ok(!result.url.includes('secret'));
        if (url.hostname === 'api-gohan-v1.onrender.com') {
          assert.equal(url.searchParams.get('url'), link);
          assert.equal(url.searchParams.get('download'), 'true');
        }
        if (attempts.length === 1) throw new Error('HTTP 403 o archivo inválido');
      }
    });
    assert.deepEqual(attempts, random() < 0.5
      ? ['cdn.example', 'api-gohan-v1.onrender.com']
      : ['api-gohan-v1.onrender.com', 'cdn.example']);
    assert.equal(new URL(result.url).hostname, attempts[1]);
    assert.equal(requests, 1);
  }
});

test('TikTok pasa a Gohan ante cuota, timeout o JSON inválido y no reintenta tras éxito', async () => {
  for (const fetchImpl of [
    async () => ({ ok: false, status: 429 }),
    async () => { throw new Error('timeout'); },
    async () => ({ ok: true, json: async () => { throw new Error('JSON'); } })
  ]) {
    let prepared = 0;
    const result = await requestTiktok(link, { random: () => 0, fetchImpl, prepare: async () => { prepared++; } });
    assert.equal(new URL(result.url).hostname, 'api-gohan-v1.onrender.com');
    assert.equal(prepared, 1);
  }
  await requestTiktok(link, { random: () => 0.99, fetchImpl: async () => assert.fail('No consultar otra API tras éxito') });
  let attempts = 0;
  await assert.rejects(requestTiktok(link, {
    random: () => 0.99,
    fetchImpl: async () => { attempts++; throw new Error('secret'); },
    prepare: async () => { attempts++; throw new Error('secret'); }
  }), error => /ninguna API/.test(error.message) && !error.message.includes('secret'));
  assert.equal(attempts, 2);
});

test('TikTok acepta enlaces cortos y de videos y rechaza otros destinos', () => {
  for (const url of [link, 'https://vm.tiktok.com/abc/', 'https://www.tiktok.com/@user/video/7655277426997497101']) assert.equal(tiktokUrl(url), url);
  for (const url of ['https://tiktok.com.evil.test/video/123', 'file:///video', 'https://www.tiktok.com/@user', 'https://user:pass@vt.tiktok.com/abc/']) assert.throws(() => tiktokUrl(url));
});

test('TikTok consulta el endpoint y usa play o hdplay, sin exponer la clave', async () => {
  for (const field of ['play', 'hdplay']) {
    const result = await requestTiktok(link, { random: () => 0, apiKey: 'secret', fetchImpl: async (url, options) => {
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
    random: () => 0, fetchImpl: async () => response,
    prepare: async () => { throw new Error('Gohan no disponible'); }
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
