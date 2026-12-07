import test from 'node:test';
import assert from 'node:assert/strict';
import { access, copyFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tiktokUrl, requestTiktok, executeTiktok } from '../src/tiktok.js';
import { withTempJob } from '../src/cleanup.js';
import { runFFmpeg } from '../src/media.js';
import { loadCommands } from '../src/command-loader.js';

const link = 'https://vt.tiktok.com/ZSsW8t1Bo/';

test('Alya TikTok autentica por Bearer y selecciona HD, sin marca o con marca en ese orden', async () => {
  const formats = ['watermark', 'nowatermark', 'nowatermarkhd'].map(type => ({ type, url: `https://cdn.example/${type}.mp4` }));
  for (let length = 3; length > 0; length--) {
    const result = await requestTiktok(link, { apiKey: '', nexusApiKey: '', alyaApiKey: 'alya-secret', fetchImpl: async (url, options) => {
      assert.equal(url.origin + url.pathname, 'https://api.alyachan.dev/api/downloader/tiktok');
      assert.equal(url.searchParams.get('url'), link);
      assert.ok(!url.href.includes('secret'));
      assert.deepEqual(options.headers, { Authorization: 'Bearer alya-secret' });
      assert.equal(options.redirect, 'error');
      return { ok: true, json: async () => ({ status: true, data: { title: 'Video', result: [null, { type: 'nowatermarkhd', url: 'file:///private' }, ...formats.slice(0, length)] } }) };
    } });
    assert.equal(result.url, formats[length - 1].url);
  }
});

test('TikTok prueba las tres APIs sin repetir y Alya falla de forma controlada', async () => {
  for (const response of [
    ...[401, 403, 429].map(status => ({ ok: false, status })),
    { ok: true, json: async () => { throw new Error('invalid'); } },
    ...[{ status: false }, { status: true, data: { result: [] } }, { status: true, data: { result: [{ type: 'music', url: 'https://cdn.example/audio' }] } }]
      .map(data => ({ ok: true, json: async () => data }))
  ]) {
    const hosts = [];
    await assert.rejects(requestTiktok(link, { apiKey: 's', nexusApiKey: 'n', alyaApiKey: 'a', random: () => 0.99,
      fetchImpl: async value => { hosts.push(new URL(value).hostname); return response; }
    }));
    assert.deepEqual(hosts, ['sylphyy.xyz', 'panel.apinexus.fun', 'api.alyachan.dev']);
  }
  for (const sequence of [[0.99, 0.99], [0, 0.99], [0.99, 0]]) {
    const choices = [...sequence], hosts = [];
    await requestTiktok(link, { apiKey: 's', nexusApiKey: 'n', alyaApiKey: 'a', random: () => choices.shift(),
      fetchImpl: async value => {
        const host = new URL(value).hostname; hosts.push(host);
        return { ok: true, json: async () => host === 'api.alyachan.dev'
          ? { status: true, data: { result: [{ type: 'nowatermarkhd', url: 'https://cdn.example/a.mp4' }] } }
          : host === 'panel.apinexus.fun' ? { success: true, data: { videoUrl: 'https://cdn.example/a.mp4' } }
          : { status: true, result: { play: 'https://cdn.example/a.mp4' } } };
      }, prepare: async () => { if (hosts.length < 3) throw new Error('descarga'); }
    });
    assert.equal(new Set(hosts).size, 3);
  }
});

test('TikTok sortea Nexus y Sylphyy, aísla claves y cambia tras fallos de preparación', async () => {
  for (const random of [() => 0, () => 0.99]) {
    const hosts = []; let prepared = 0;
    await requestTiktok(link, { alyaApiKey: '', apiKey: 's-key', nexusApiKey: 'n-key', random,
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
    const result = await requestTiktok(link, { alyaApiKey: '', apiKey: 's', nexusApiKey: 'n', random: () => 0, fetchImpl: async () => {
      calls++;
      return calls === 1 ? response : { ok: true, json: async () => ({ status: true, result: { play: 'https://cdn.example/a.mp4' } }) };
    } });
    assert.equal(calls, 2); assert.equal(result.url, 'https://cdn.example/a.mp4');
  }
  let calls = 0;
  await requestTiktok(link, { alyaApiKey: '', apiKey: '', nexusApiKey: 'n', fetchImpl: async value => {
    calls++; assert.equal(new URL(value).hostname, 'panel.apinexus.fun');
    return { ok: true, json: async () => ({ success: true, data: { videoUrl: 'https://cdn.example/a.mp4' } }) };
  } });
  assert.equal(calls, 1);
  await assert.rejects(requestTiktok(link, { alyaApiKey: '', apiKey: '', nexusApiKey: '', fetchImpl: async () => assert.fail() }), /Configura/);
});

test('TikTok acepta enlaces cortos y de videos y rechaza otros destinos', () => {
  for (const url of [link, 'https://vm.tiktok.com/abc/', 'https://www.tiktok.com/@user/video/7655277426997497101']) assert.equal(tiktokUrl(url), url);
  for (const url of ['https://tiktok.com.evil.test/video/123', 'file:///video', 'https://www.tiktok.com/@user', 'https://user:pass@vt.tiktok.com/abc/']) assert.throws(() => tiktokUrl(url));
});

test('TikTok consulta el endpoint y usa play o hdplay, sin exponer la clave', async () => {
  for (const field of ['play', 'hdplay']) {
    const result = await requestTiktok(link, { alyaApiKey: '', apiKey: 'secret', nexusApiKey: '', fetchImpl: async (url, options) => {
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
  ]) await assert.rejects(requestTiktok(link, { alyaApiKey: '',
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
