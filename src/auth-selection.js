import { mkdir, readFile, writeFile, rename, realpath } from 'node:fs/promises';
import { join, resolve, relative, isAbsolute } from 'node:path';
import { randomUUID } from 'node:crypto';
export async function selectAuthDirectory(root, fresh = false) {
  const base = await realpath(root);
  const pointer = join(base, 'auth', 'main-session.json');
  let directory = 'auth';
  if (fresh) directory = `auth-sessions/${randomUUID()}`;
  else {
    try {
      const saved = JSON.parse(await readFile(pointer, 'utf8'));
      if (!/^auth-sessions\/[a-f0-9-]{36}$/.test(saved.directory)) throw new Error('Ruta de sesión guardada inválida.');
      directory = saved.directory;
    } catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  const path = resolve(base, directory);
  await mkdir(path, { recursive: true });
  const rel = relative(base, await realpath(path));
  if (isAbsolute(rel) || rel.startsWith('..')) throw new Error('La sesión está fuera de la carpeta del bot.');
  return {
    path,
    async commit() {
      if (!fresh) return;
      await mkdir(join(base, 'auth'), { recursive: true });
      await writeFile(`${pointer}.tmp`, JSON.stringify({ directory }));
      await rename(`${pointer}.tmp`, pointer);
    }
  };
}
