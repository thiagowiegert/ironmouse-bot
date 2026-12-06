import test from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import { stat } from 'node:fs/promises';
import { withDownloaded } from '../src/media.js';

test('descarga 25 MB a disco y elimina el temporal al terminar o fallar', async () => {
  const downloader = async () => Readable.from((function* () {
    for (let i = 0; i < 25; i++) yield Buffer.alloc(1024 * 1024);
  })());
  let saved;
  await withDownloaded({ type: 'video', data: { fileLength: 25 * 1024 * 1024 } }, async path => {
    saved = path;
    assert.equal((await stat(path)).size, 25 * 1024 * 1024);
  }, downloader);
  await assert.rejects(stat(saved), { code: 'ENOENT' });
  await assert.rejects(withDownloaded({ type: 'video', data: {} }, async path => {
    saved = path; throw new Error('Conversión fallida');
  }, downloader), /Conversión fallida/);
  await assert.rejects(stat(saved), { code: 'ENOENT' });
});
