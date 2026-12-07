import test from 'node:test';
import assert from 'node:assert/strict';
import { youtubeUrl, requestDownload } from '../src/youtube.js';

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

test('Respaldo v2 usa solo url y mantiene la clave en el header', async () => {
  const result = await requestDownload('https://youtu.be/ZBxBZaTd0wI', 'video', {
    backup: true, apiKey: 'secret', fetchImpl: async (url, options) => {
      assert.equal(url.pathname, '/download/v2/ytmp4');
      assert.deepEqual([...url.searchParams.keys()], ['url']);
      assert.equal(options.headers['X-API-Key'], 'secret');
      assert.equal(options.redirect, 'error');
      return { ok: true, json: async () => ({ status: true, result: { title: 'Video', dl_url: 'https://cdn.example/video.mp4' } }) };
    }
  });
  assert.equal(result.title, 'Video');
});

test('ytmp4 usa respaldo ante fallos de consulta, descarga o conversión, sin duplicar envíos', async () => {
  for (const failure of ['consulta', 'descarga', 'conversión', 'ambos', 'envío', 'ninguno']) {
    const attempts = [];
    let sends = 0, output;
    const ctx = {
      args: ['https://youtu.be/ZBxBZaTd0wI'], command: 'ytmp4', jid: 'test',
      reply: async () => {}, setStage: () => {}, quoteCopy: () => ({}),
      services: { youtube: {
        requestDownload: async (_, mode, { backup }) => {
          assert.equal(mode, 'video'); attempts.push(backup);
          if (failure === 'ambos' || (!backup && failure === 'consulta')) throw new Error('consulta');
          return { url: backup ? 'backup' : 'primary', title: 'Video' };
        },
        downloadFile: async (url, target) => {
          if (url === 'primary' && failure === 'descarga') throw new Error('descarga');
          await writeFile(target, 'fixture');
        },
        runFFmpeg: async args => {
          if (attempts.length === 1 && failure === 'conversión') throw new Error('conversión');
          output = args.at(-1); await writeFile(output, 'video');
        }
      } },
      socket: { sendMessage: async () => { sends++; if (failure === 'envío') throw new Error('envío'); } }
    };
    if (['ambos', 'envío'].includes(failure)) await assert.rejects(executeYoutube(ctx, 'video'));
    else await executeYoutube(ctx, 'video');
    assert.deepEqual(attempts, ['ninguno', 'envío'].includes(failure) ? [false] : [false, true]);
    assert.equal(sends, failure === 'ambos' ? 0 : 1);
    if (output) await assert.rejects(access(output), { code: 'ENOENT' });
  }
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
