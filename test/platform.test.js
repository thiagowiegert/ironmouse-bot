import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { selectFFmpeg } from '../src/ffmpeg.js';

test('el arranque rechaza otros sistemas antes de cargar el bot', async () => {
  const url = new URL('../bot.js', import.meta.url).href;
  await assert.rejects(promisify(execFile)(process.execPath, ['--input-type=module', '-e',
    `Object.defineProperty(process, 'platform', { value: 'linux' }); await import(${JSON.stringify(url)});`
  ], { windowsHide: true }), error => error.code === 1 && /solo funciona en Windows/.test(error.stderr));
});

test('FFmpeg en Windows usa ruta explícita, binario incluido o ejecutable del sistema', () => {
  assert.equal(selectFFmpeg({env:{FFMPEG_PATH:'C:/custom path/ffmpeg.exe'}}), 'C:/custom path/ffmpeg.exe');
  assert.equal(selectFFmpeg({env:{},bundled:()=> 'C:/bundle/ffmpeg.exe',exists:()=>true}), 'C:/bundle/ffmpeg.exe');
  assert.equal(selectFFmpeg({env:{},bundled:()=> 'missing',exists:()=>false}), 'ffmpeg.exe');
  assert.equal(selectFFmpeg({env:{},bundled:()=>{throw Error();}}), 'ffmpeg.exe');
});

test('el lanzador ejecuta el diagnóstico desde otra carpeta sin abrir WhatsApp', async () => {
  const { stdout } = await promisify(execFile)(process.execPath, [fileURLToPath(new URL('../bot.js', import.meta.url)), 'doctor'], {
    cwd: tmpdir(), timeout: 60000, windowsHide: true
  });
  assert.match(stdout, /sharp \(imágenes\): OK/);
  assert.match(stdout, /Baileys: OK/);
  assert.match(stdout, /FFmpeg y códecs: OK/);
});
