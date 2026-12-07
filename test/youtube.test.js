import test from 'node:test';
import assert from 'node:assert/strict';
import { youtubeUrl, requestDownload, requestNexusAudio } from '../src/youtube.js';
import config from '../config.js';

test('Neoxr solicita audio 128kbps y no filtra la clave en errores', async () => {
  const result = await requestDownload('https://youtu.be/T1ASRYe_J_w?si=test', 'audio', {
    provider: 'neoxr', neoxrApiKey: 'test-secret', fetchImpl: async (url, options) => {
      assert.equal(url.origin + url.pathname, 'https://api.neoxr.eu/api/youtube');
      assert.equal(url.searchParams.get('url'), 'https://www.youtube.com/watch?v=T1ASRYe_J_w');
      assert.equal(url.searchParams.get('type'), 'audio');
      assert.equal(url.searchParams.get('quality'), '128kbps');
      assert.equal(url.searchParams.get('apikey'), 'test-secret');
      assert.equal(options.redirect, 'error');
      return { ok: true, json: async () => ({ status: true, title: 'Video', data: { url: 'https://cdn.example/a.mp3' } }) };
    }
  });
  assert.equal(result.url, 'https://cdn.example/a.mp3');
  for (const fetchImpl of [
    async () => { throw new Error('test-secret'); },
    async () => ({ ok: false, status: 429 }),
    async () => ({ ok: true, json: async () => { throw new Error('test-secret'); } }),
    ...[null, 'http://cdn.example/a', 'file:///private'].map(url => async () => ({ ok: true, json: async () => ({ status: true, data: { url } }) }))
  ]) await assert.rejects(requestDownload('https://youtu.be/T1ASRYe_J_w', 'audio', {
    provider: 'neoxr', neoxrApiKey: 'test-secret', fetchImpl
  }), error => !error.stack.includes('test-secret') && !error.cause);
  await assert.rejects(requestDownload('https://youtu.be/T1ASRYe_J_w', 'video', { provider: 'neoxr' }), /incompatible/);
});

test('Nexus recibe solo su clave por POST y normaliza el CDN a HTTPS', async () => {
  const result = await requestDownload('https://youtu.be/ZBxBZaTd0wI', 'audio', {
    provider: 'nexus', apiKey: 'sylphyy-secret', nexusApiKey: 'nexus-secret', fetchImpl: async (url, options) => {
      assert.equal(url, 'https://panel.apinexus.fun/api/youtube/mp3');
      assert.equal(options.method, 'POST');
      assert.equal(options.headers['x-api-key'], 'nexus-secret');
      assert.ok(!JSON.stringify(options).includes('sylphyy-secret'));
      assert.deepEqual(JSON.parse(options.body), { url: 'https://www.youtube.com/watch?v=ZBxBZaTd0wI' });
      return { ok: true, json: async () => ({ success: true, data: { audio: 'http://api.apinexus.fun/cdn/test.mp3', titulo: 'Audio' } }) };
    }
  });
  assert.equal(result.url, 'https://api.apinexus.fun/cdn/test.mp3');
  assert.equal(result.title, 'Audio');
  for (const audio of ['http://other.test/a.mp3', 'file:///audio', 'https://user:pass@example.com/a']) {
    await assert.rejects(requestNexusAudio('https://youtu.be/ZBxBZaTd0wI', { apiKey: 'key', fetchImpl: async () => ({ ok: true, json: async () => ({ success: true, data: { audio } }) }) }));
  }
  await assert.rejects(requestNexusAudio('https://youtu.be/ZBxBZaTd0wI', { apiKey: '' }), /nexusApiKey/);
});

test('YouTube valida enlaces y elimina parámetros ajenos', () => {
  assert.equal(youtubeUrl('https://youtu.be/LJhG4yob_Rk?si=abc'), 'https://www.youtube.com/watch?v=LJhG4yob_Rk');
  assert.equal(youtubeUrl('https://www.youtube.com/shorts/LJhG4yob_Rk'), 'https://www.youtube.com/watch?v=LJhG4yob_Rk');
  for (const url of ['https://evil.test/watch?v=LJhG4yob_Rk', 'file:///video', 'https://youtube.com/', 'https://youtube.com.evil.test/watch?v=LJhG4yob_Rk']) assert.throws(() => youtubeUrl(url));
});
test('Sylphyy usa modo y clave en header, no en URL', async () => {
  for (const mode of ['audio', 'video']) {
    const data = await requestDownload('https://youtu.be/LJhG4yob_Rk', mode, { apiKey: 'test-secret', fetchImpl: async (url, options) => {
      assert.equal(url.searchParams.get('mode'), mode);
      assert.equal(url.searchParams.get('q'), mode === 'video' ? '1080' : '320');
      assert.equal(url.searchParams.get('url'), 'https://www.youtube.com/watch?v=LJhG4yob_Rk');
      assert.ok(!url.href.includes('test-secret'));
      assert.equal(options.headers['X-API-Key'], 'test-secret');
      return { ok: true, json: async () => ({ status: true, result: { dl_url: 'https://cdn.example/a.mp3', title: 'Titulo', type: 'video' } }) };
    } });
    assert.equal(data.title, 'Titulo');
  }
});
test('Errores de API y configuración no exponen clave ni cuerpo remoto', async () => {
  await assert.rejects(requestDownload('https://youtu.be/LJhG4yob_Rk', 'audio', { apiKey: '' }), /sylphyyApiKey/);
  await assert.rejects(requestDownload('https://youtu.be/LJhG4yob_Rk', 'audio', { apiKey: 'secret', fetchImpl: async () => ({ ok: false, status: 401 }) }), /HTTP 401/);
  await assert.rejects(requestDownload('https://youtu.be/LJhG4yob_Rk', 'video', { apiKey: 'secret', fetchImpl: async () => ({ ok: true, json: async () => ({ status: true, result: {} }) }) }), /enlace de descarga/);
});

import { executeYoutube } from '../src/youtube.js';
import { withTempJob } from '../src/cleanup.js';
import { runFFmpeg } from '../src/media.js';
import { copyFile, access, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

test('ytmp3 sortea APIs y cambia ante fallos de consulta, descarga o conversión', async () => {
  const previous = { sylphyyApiKey: config.sylphyyApiKey, nexusApiKey: config.nexusApiKey, neoxrApiKey: config.neoxrApiKey };
  Object.assign(config, { sylphyyApiKey: 'test', nexusApiKey: 'test', neoxrApiKey: '' });
  try {
    for (const random of [() => 0, () => 0.99]) for (const failure of ['consulta', 'descarga', 'conversión', 'ambos', 'envío', 'ninguno']) {
      const calls = []; let sends = 0; const paths = [];
      const ctx = { args: ['https://youtu.be/ZBxBZaTd0wI'], command: 'ytmp3', jid: 'test', reply: async () => {}, setStage: () => {}, quoteCopy: () => ({}),
        services: { youtube: { random,
          requestDownload: async (_, mode, { provider }) => {
            assert.equal(mode, 'audio'); calls.push(provider);
            if (failure === 'ambos' || (calls.length === 1 && failure === 'consulta')) throw new Error('consulta');
            return { url: 'mock', title: 'Audio' };
          },
          downloadFile: async (_, target) => { paths.push(target); await writeFile(target, 'audio'); if (calls.length === 1 && failure === 'descarga') throw new Error('descarga'); },
          runFFmpeg: async args => { if (calls.length === 1 && failure === 'conversión') throw new Error('conversión'); paths.push(args.at(-1)); await writeFile(args.at(-1), 'mp3'); }
        } }, socket: { sendMessage: async () => { sends++; if (failure === 'envío') throw new Error('envío'); } }
      };
      if (['ambos', 'envío'].includes(failure)) await assert.rejects(executeYoutube(ctx, 'audio'));
      else await executeYoutube(ctx, 'audio');
      const order = random() === 0 ? ['nexus', 'sylphyy'] : ['sylphyy', 'nexus'];
      assert.deepEqual(calls, ['envío', 'ninguno'].includes(failure) ? order.slice(0, 1) : order);
      assert.equal(sends, failure === 'ambos' ? 0 : 1);
      for (const path of paths) await assert.rejects(access(path));
    }
    for (const mode of ['audio', 'video']) {
      config.nexusApiKey = '';
      let calls = 0;
      await assert.rejects(executeYoutube({ args: ['https://youtu.be/ZBxBZaTd0wI'], reply: async () => {}, setStage: () => {}, services: { youtube: {
        requestDownload: async (_, __, { provider }) => { calls++; assert.equal(provider, 'sylphyy'); throw new Error('fallo'); }
      } } }, mode));
      assert.equal(calls, 1);
    }
  } finally { Object.assign(config, previous); }
});

test('ytmp3 y ytmp4 convierten y limpian archivos incluso si falla el envío', async () => {
  await withTempJob('download', async directory => {
    const fixture = join(directory, 'fixture.mp4');
    await runFFmpeg(['-f','lavfi','-i','color=c=red:s=64x64:r=15','-f','lavfi','-i','sine=frequency=440','-t','0.4','-c:v','libx264','-c:a','aac',fixture]);
    for (const mode of ['audio','video']) for (const fail of [false,true]) {
      let sentPath;
      const ctx = { args:['https://youtu.be/LJhG4yob_Rk'], command:mode==='audio'?'ytmp3':'ytmp4', jid:'test', reply:async()=>{}, setStage:()=>{}, quoteCopy:()=>({}), services:{youtube:{requestDownload:async()=>({url:'mock',title:'test'}),downloadFile:async(_,target)=>copyFile(fixture,target)}}, socket:{sendMessage:async(_,body)=>{
        sentPath=(body.audio || body.video).url;
        await access(sentPath);
        assert.equal(body.mimetype,mode==='audio'?'audio/mpeg':'video/mp4');
        if(fail) throw new Error('envio simulado');
      }}};
      if(fail) await assert.rejects(executeYoutube(ctx,mode),/envio simulado/);
      else await executeYoutube(ctx,mode);
      assert.ok(sentPath);
      await assert.rejects(access(sentPath),{code:'ENOENT'});
    }
  });
});
