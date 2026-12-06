import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, stat, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { movableAuth, moveSessionFolder, sessionPhone } from '../src/subbot-folder.js';
test('renombra sin perder claves y guarda actualizaciones solo en el directorio nuevo', async () => {
  const root = await mkdtemp(join(tmpdir(), 'ironmouse-folder-'));
  try {
    const old = join(root, 'pending'); await mkdir(old);
    const factory = async dir => {
      let creds = {}; try { creds = JSON.parse(await readFile(join(dir, 'creds.json'), 'utf8')); } catch {}
      return { state: { creds, keys: {
        get: async () => readFile(join(dir, 'keys.json'), 'utf8'),
        set: async data => writeFile(join(dir, 'keys.json'), JSON.stringify(data))
      } }, saveCreds: () => writeFile(join(dir, 'creds.json'), JSON.stringify(creds)) };
    };
    const auth = await movableAuth(factory, old);
    auth.state.creds.me = { id: '595981111111:2@s.whatsapp.net' };
    await auth.saveCreds();
    const before = auth.state.keys.set({ before: true });
    const moved = auth.relocate(() => moveSessionFolder(root, old, sessionPhone(auth.state.creds)), async () => {});
    const after = auth.state.keys.set({ after: true });
    await Promise.all([before, moved, after]);
    auth.state.creds.updated = true; await auth.saveCreds();
    const dest = join(root, '595981111111');
    assert.equal(JSON.parse(await readFile(join(dest, 'creds.json'), 'utf8')).updated, true);
    assert.deepEqual(JSON.parse(await auth.state.keys.get()), { after: true });
    await assert.rejects(stat(old), { code: 'ENOENT' });
    const other = join(root, 'other'); await mkdir(other); await writeFile(join(other, 'keep'), 'keep');
    assert.equal(await moveSessionFolder(root, other, '595981111111'), undefined);
    assert.equal(await readFile(join(other, 'keep'), 'utf8'), 'keep');
    await assert.rejects(moveSessionFolder(root, other, '../outside'));
    assert.equal(sessionPhone({ me: { id: '123456789@lid' } }), undefined);
  } finally { await rm(root, { recursive: true, force: true }); }
});
