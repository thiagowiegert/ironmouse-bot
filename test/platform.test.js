import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { selectFFmpeg } from '../src/ffmpeg.js';

test('FFmpeg respeta la ruta explícita y elige binarios por plataforma', () => {
  for (const platform of ['win32', 'linux', 'darwin', 'android']) {
    assert.equal(selectFFmpeg({ platform, env: { FFMPEG_PATH: '/custom path/ffmpeg' }, bundled: () => { throw Error(); } }), '/custom path/ffmpeg');
  }
  for (const platform of ['win32', 'linux', 'darwin']) {
    assert.equal(selectFFmpeg({ platform, env: {}, bundled: () => '/bundle/ffmpeg', exists: () => true }), '/bundle/ffmpeg');
    assert.equal(selectFFmpeg({ platform, env: {}, bundled: () => '/missing', exists: () => false }), 'ffmpeg');
    assert.equal(selectFFmpeg({ platform, env: {}, bundled: () => { throw Error('No instalado'); } }), 'ffmpeg');
  }
  for (const options of [{ platform: 'android', env: {} }, { platform: 'linux', env: { TERMUX_VERSION: 'test' } }]) {
    assert.equal(selectFFmpeg({ ...options, bundled: () => assert.fail('Android no usa binarios de escritorio') }), 'ffmpeg');
  }
});

test('el lanzador ejecuta el diagnóstico desde otra carpeta sin abrir WhatsApp', async () => {
  const { stdout } = await promisify(execFile)(process.execPath, [fileURLToPath(new URL('../iniciar.js', import.meta.url)), 'doctor'], {
    cwd: tmpdir(), timeout: 60000, windowsHide: true
  });
  assert.match(stdout, /sharp \(imágenes\): OK/);
  assert.match(stdout, /Baileys: OK/);
  assert.match(stdout, /FFmpeg y códecs: OK/);
});
