import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, readFile, rm, stat, utimes, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { cleanupFiles } from '../src/cleanup.js';

test('limpia temporales huérfanos; conserva trabajos activos, recientes, sesiones y archivos ajenos', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ironmouse-clean-test-'));
  const now = Date.now(), old = now - 2 * 86400000;
  try {
    for (const [name, pid, createdAt] of [['download-old', 101, old], ['sticker-active', 102, old], ['download-new', 101, now]]) {
      const dir = join(root, 'tmp', name); await mkdir(dir, { recursive: true });
      await writeFile(join(dir, '.owner.json'), JSON.stringify({ app: 'Ironmouse-Bot', pid, createdAt }));
      await writeFile(join(dir, 'media'), 'data');
    }
    for (const name of ['auth', 'subbots', 'node_modules', 'runtime']) {
      await mkdir(join(root, name)); await writeFile(join(root, name, 'keep'), 'keep');
    }
    await mkdir(join(root, 'tmp', 'personal')); await writeFile(join(root, 'tmp', 'personal', 'keep'), 'keep');
    await writeFile(join(root, 'test-results.log'), 'old log');
    const ago = new Date(now - 8 * 86400000); await utimes(join(root, 'test-results.log'), ago, ago);
    const options = { root, now, isAlive: pid => pid === 102 };
    const preview = await cleanupFiles({ ...options, dryRun: true });
    assert.deepEqual(preview.removed.sort(), ['test-results.log', 'tmp/download-old']);
    await stat(join(root, 'tmp', 'download-old'));
    await cleanupFiles(options);
    await assert.rejects(stat(join(root, 'tmp', 'download-old')), { code: 'ENOENT' });
    for (const path of ['tmp/sticker-active', 'tmp/download-new', 'tmp/personal', 'auth', 'subbots', 'node_modules', 'runtime']) await stat(join(root, path));
  } finally { await rm(root, { recursive: true, force: true }); }
});
test('no sigue enlaces de temporales hacia carpetas protegidas', async t => {
  const root = await mkdtemp(join(tmpdir(), 'ironmouse-clean-link-'));
  try {
    await mkdir(join(root, 'auth')); await writeFile(join(root, 'auth', 'keep'), 'protected');
    await mkdir(join(root, 'tmp', 'download-old'), { recursive: true });
    await writeFile(join(root, 'tmp', 'download-old', '.owner.json'), JSON.stringify({ app: 'Ironmouse-Bot', pid: 101, createdAt: 0 }));
    try { await symlink(join(root, 'auth'), join(root, 'tmp', 'download-old', 'link'), 'junction'); }
    catch (error) { if (error.code === 'EPERM') { t.skip('Windows no permite crear enlaces en este entorno de pruebas.'); return; } throw error; }
    const result = await cleanupFiles({ root, isAlive: () => false });
    assert.equal(result.removed.length, 0); assert.equal(result.errors.length, 1);
    assert.equal(await readFile(join(root, 'auth', 'keep'), 'utf8'), 'protected');
  } finally { await rm(root, { recursive: true, force: true }); }
});

