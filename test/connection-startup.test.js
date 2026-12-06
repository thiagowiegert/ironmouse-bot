import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { selectAuthDirectory } from '../src/auth-selection.js';
import { connectionHint } from '../src/connection-help.js';
test('distingue errores de DNS y sesiones sin recomendar borrar credenciales', () => {
  assert.match(connectionHint(new Error('WebSocket Error (getaddrinfo ENOTFOUND web.whatsapp.com)')), /DNS/);
  assert.match(connectionHint({ output: { statusCode: 401 } }), /NUEVA-VINCULACION/);
  assert.match(connectionHint({ output: { statusCode: 440 } }), /Otra instancia/);
});
test('nueva vinculación conserva la sesión anterior y solo la cambia al conectar', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ironmouse-startup-'));
  try {
    await mkdir(join(root, 'auth')); await writeFile(join(root, 'auth', 'creds.json'), 'original');
    const old = await selectAuthDirectory(root);
    const fresh = await selectAuthDirectory(root, true);
    assert.notEqual(old.path, fresh.path);
    assert.equal((await selectAuthDirectory(root)).path, old.path);
    await fresh.commit();
    assert.equal((await selectAuthDirectory(root)).path, fresh.path);
    assert.equal(await readFile(join(root, 'auth', 'creds.json'), 'utf8'), 'original');
  } finally { await rm(root, { recursive: true, force: true }); }
});
