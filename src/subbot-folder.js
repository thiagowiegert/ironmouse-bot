import { rename, lstat, realpath } from 'node:fs/promises';
import { resolve, dirname, join } from 'node:path';
export function sessionPhone(creds) {
  return /^(\d{8,15})(?::\d+)?@s\.whatsapp\.net$/.exec(creds?.me?.id || '')?.[1];
}
// Serialize all auth I/O with relocation so no writer recreates the old folder.
export async function movableAuth(factory, initialPath) {
  let backend = await factory(initialPath), pending = Promise.resolve();
  const creds = backend.state.creds;
  const queue = fn => {
    const result = pending.then(fn);
    pending = result.catch(() => {});
    return result;
  };
  return {
    state: { creds, keys: {
      get: (...args) => queue(() => backend.state.keys.get(...args)),
      set: (...args) => queue(() => backend.state.keys.set(...args))
    } },
    saveCreds: () => queue(async () => {
      if (backend.state.creds !== creds) {
        for (const key of Object.keys(backend.state.creds)) delete backend.state.creds[key];
        Object.assign(backend.state.creds, creds);
      }
      await backend.saveCreds();
    }),
    relocate: (move, onMoved) => queue(async () => {
      const path = await move();
      if (!path) return false;
      backend = await factory(path);
      await onMoved(path);
      return true;
    })
  };
}
export async function moveSessionFolder(root, source, phone) {
  if (!/^\d{8,15}$/.test(phone)) throw new Error('Número de carpeta inválido.');
  const base = await realpath(root), from = resolve(source), to = join(base, phone);
  if (dirname(from).toLowerCase() !== base.toLowerCase()) throw new Error('La carpeta de sesión debe estar dentro de subbots.');
  if ((await lstat(from)).isSymbolicLink() || (await realpath(from)).toLowerCase() !== from.toLowerCase()) throw new Error('No se renombra una sesión enlazada fuera de su carpeta.');
  if (from.toLowerCase() === to.toLowerCase()) return undefined;
  try { await lstat(to); return undefined; } catch (error) { if (error.code !== 'ENOENT') throw error; }
  await rename(from, to);
  return to;
}
