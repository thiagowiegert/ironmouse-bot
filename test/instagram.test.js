import test from 'node:test';
import assert from 'node:assert/strict';
import { access, copyFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';
import { instagramUrl, requestInstagram, executeInstagram } from '../src/instagram.js';
import { withTempJob } from '../src/cleanup.js';
import { runFFmpeg } from '../src/media.js';
import { loadCommands } from '../src/command-loader.js';

const link = 'https://www.instagram.com/reel/DZd0irxOvOW/?hvrq=example';

test('Instagram sortea ambas APIs y cambia si falla preparar el carrusel antes de enviar', async () => {
  await withTempJob('download', async directory => {
    const photo = join(directory, 'fixture.jpg');
    await sharp({ create: { width: 16, height: 16, channels: 3, background: 'red' } }).jpeg().toFile(photo);
    for (const random of [() => 0, () => 0.99]) for (const sendFailure of [false, true]) {
      const hosts = [], downloads = []; let sent = 0;
      const ctx = { args: [link], jid: 'test', reply: async () => {}, setStage: () => {}, quoteCopy: () => ({}),
        services: { instagram: {
          requestInstagram: (url, options) => requestInstagram(url, { ...options, random, apiKey: 's', alyaApiKey: 'a', fetchImpl: async endpoint => {
            hosts.push(endpoint.hostname);
            const files = ['https://cdn.example/one', 'https://cdn.example/two'];
            return { ok: true, json: async () => endpoint.hostname === 'sylphyy.xyz'
              ? { status: true, result: files }
              : { status: true, data: { result: files.map(url => ({ url })) } } };
          } }),
          downloadFile: async (_, target) => {
            downloads.push(target);
            if (downloads.length === 2) { assert.equal(sent, 0); throw new Error('descarga'); }
            await copyFile(photo, target);
          }
        } }, socket: { sendMessage: async () => { sent++; if (sendFailure) throw new Error('envío'); } }
      };
      if (sendFailure) await assert.rejects(executeInstagram(ctx), /envío/);
      else await executeInstagram(ctx);
      assert.deepEqual(hosts, random() === 0 ? ['api.alyachan.dev', 'sylphyy.xyz'] : ['sylphyy.xyz', 'api.alyachan.dev']);
      assert.equal(sent, sendFailure ? 1 : 2);
      for (const path of downloads) await assert.rejects(access(path));
    }
  });
});

test('Instagram usa AlyaChan ante errores de Sylphyy, separa claves y conserva orden', async () => {
  for (const failure of ['http', 'timeout', 'json', 'empty']) {
    const hosts = [];
    const result = await requestInstagram(link, {
      apiKey: 'sylphyy-secret', random: () => 0.99, alyaApiKey: 'alya-secret', fetchImpl: async (url, options) => {
        hosts.push(url.hostname);
        assert.equal(url.searchParams.get('url'), link);
        assert.ok(!url.href.includes('secret'));
        assert.equal(options.redirect, 'error');
        if (hosts.length === 1) {
          assert.deepEqual(options.headers, { 'X-API-Key': 'sylphyy-secret' });
          if (failure === 'timeout') throw new Error('timeout');
          if (failure === 'http') return { ok: false, status: 429 };
          return { ok: true, json: async () => { if (failure === 'json') throw new Error('invalid'); return { status: true, result: [] }; } };
        }
        assert.equal(url.pathname, '/api/downloader/ig');
        assert.deepEqual(options.headers, { Authorization: 'Bearer alya-secret' });
        return { ok: true, json: async () => ({ status: true, data: { result: [
          { type: 'image', url: 'https://cdn.example/photo', thumbnail: 'https://cdn.example/thumb' },
          { type: 'video', url: 'https://cdn.example/video' }
        ] } }) };
      }
    });
    assert.deepEqual(hosts, ['sylphyy.xyz', 'api.alyachan.dev']);
    assert.deepEqual(result, ['https://cdn.example/photo', 'https://cdn.example/video']);
  }
});

test('Instagram no consulta respaldo sin clave o tras éxito y rechaza respuestas inválidas', async () => {
  let calls = 0;
  const success = await requestInstagram(link, { random: () => 0.99, alyaApiKey: 'key', fetchImpl: async () => {
    calls++; return { ok: true, json: async () => ({ status: true, result: ['https://cdn.example/file'] }) };
  } });
  assert.equal(calls, 1); assert.equal(success.length, 1);
  calls = 0;
  await assert.rejects(requestInstagram(link, { random: () => 0.99, alyaApiKey: '', fetchImpl: async () => { calls++; throw new Error('timeout'); } }));
  assert.equal(calls, 1);
  for (const response of [
    ...[400, 401, 403, 429].map(status => ({ ok: false, status })),
    { ok: true, json: async () => { throw new Error('JSON'); } },
    ...[null, [], [null], [{ url: 'file:///private' }], [{ url: 'https://user:pass@cdn.example/a' }]]
      .map(result => ({ ok: true, json: async () => ({ status: true, data: { result } }) }))
  ]) {
    calls = 0;
    await assert.rejects(requestInstagram(link, { random: () => 0.99, alyaApiKey: 'key', fetchImpl: async () => {
      calls++; return calls === 1 ? { ok: false, status: 500 } : response;
    } }));
    assert.equal(calls, 2);
  }
});

test('Instagram valida publicaciones y reels sin aceptar dominios ajenos o perfiles', () => {
  for (const url of [link, 'https://instagram.com/p/abc_123/', 'https://www.instagram.com/tv/abc/']) assert.equal(instagramUrl(url), url);
  for (const url of ['https://instagram.com.evil.test/p/abc/', 'file:///video', 'https://instagram.com/user/', 'https://user:pass@instagram.com/p/abc/']) assert.throws(() => instagramUrl(url));
});

test('Instagram usa el endpoint, clave en header y arreglo completo de archivos', async () => {
  const files = ['https://cdn.example/?token=image', 'https://cdn.example/?token=video'];
  const result = await requestInstagram(link, { apiKey: 'secret', fetchImpl: async (url, options) => {
    assert.equal(url.origin + url.pathname, 'https://sylphyy.xyz/download/instagram');
    assert.equal(url.searchParams.get('url'), link);
    assert.ok(!url.href.includes('secret'));
    assert.equal(options.headers['X-API-Key'], 'secret');
    return { ok: true, json: async () => ({ status: true, count: 2, result: files }) };
  } });
  assert.deepEqual(result, files);
  for (const response of [
    { ok: false, status: 401 },
    { ok: true, json: async () => { throw new Error('JSON'); } },
    ...[ { status: false }, { status: true, result: [] }, { status: true, result: ['file:///private'] }, { status: true, result: [null] } ]
      .map(data => ({ ok: true, json: async () => data }))
  ]) await assert.rejects(requestInstagram(link, { fetchImpl: async () => response }));
});

test('Instagram está cargado, figura en el menú y explica entradas inválidas', async () => {
  const { commands } = await loadCommands();
  assert.ok(commands.get('instagram').media);
  await commands.get('menu').execute({ reply: async text => assert.match(text, /\*#instagram\*/) });
  for (const args of [[], ['https://example.com/']]) {
    const replies = [];
    await commands.get('instagram').execute({ args, reply: async text => replies.push(text) });
    assert.equal(replies.length, 1);
    assert.match(replies[0], /instagram/i);
  }
});

test('Instagram distingue imagen/video sin extensión, conserva orden y limpia ante fallos', async () => {
  await withTempJob('download', async directory => {
    const photo = join(directory, 'photo'), video = join(directory, 'video.mp4');
    await sharp({ create: { width: 64, height: 64, channels: 3, background: 'red' } }).jpeg().toFile(photo);
    await runFFmpeg(['-f', 'lavfi', '-i', 'color=c=red:s=64x64:r=15', '-t', '0.4', '-c:v', 'libx264', video]);
    for (const fail of [false, true]) {
      const paths = [], types = [];
      const ctx = {
        args: [link], jid: 'test', reply: async () => {}, setStage: () => {}, quoteCopy: () => ({ key: { id: 'quoted' } }),
        services: { instagram: { requestInstagram: async (_, { prepare }) => { await prepare([photo, video]); return [photo, video]; }, downloadFile: async (source, target) => copyFile(source, target) } },
        socket: { sendMessage: async (_, body, options) => {
          const path = (body.image || body.video).url;
          paths.push(path); types.push(body.mimetype);
          await access(path);
          assert.equal(options.quoted.key.id, 'quoted');
          assert.equal(body.caption, `Instagram · ${paths.length}/2`);
          if (fail) throw new Error('envío simulado');
        } }
      };
      if (fail) await assert.rejects(executeInstagram(ctx), /envío simulado/);
      else {
        await executeInstagram(ctx);
        assert.deepEqual(types, ['image/jpeg', 'video/mp4']);
      }
      assert.ok(paths.length);
      for (const path of paths) await assert.rejects(access(path), { code: 'ENOENT' });
    }
    let downloaded;
    await assert.rejects(executeInstagram({
      args: [link], reply: async () => {}, setStage: () => {},
      services: { instagram: { requestInstagram: async (_, { prepare }) => { await prepare(['mock']); return ['mock']; }, downloadFile: async (_, target) => {
        downloaded = target;
        await writeFile(target, '<html>Error remoto</html>');
      } } },
      socket: { sendMessage: async () => assert.fail('No debe enviar HTML como video') }
    }));
    await assert.rejects(access(downloaded), { code: 'ENOENT' });
  });
});
