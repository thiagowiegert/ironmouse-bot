import { mkdir, mkdtemp, writeFile, readFile, readdir, lstat, realpath, rm, unlink } from 'node:fs/promises';
import { join, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';

export const botRoot = fileURLToPath(new URL('../', import.meta.url));
const active = new Set();
export const cleanupConfig = { temporaryMaxAgeMs: 86400000, logMaxAgeMs: 7 * 86400000, intervalMs: 3600000 };
function inside(root, path) {
  const rel = relative(root, path);
  return rel !== '' && rel !== '..' && !rel.startsWith('..\\') && !rel.startsWith('../') && !isAbsolute(rel);
}
async function tempRoot(root) {
  const path = join(resolve(root), 'tmp');
  await mkdir(path, { recursive: true });
  if ((await lstat(path)).isSymbolicLink()) throw new Error('La carpeta tmp no puede ser un enlace.');
  const actual = await realpath(path), actualRoot = await realpath(root);
  if (!inside(actualRoot, actual)) throw new Error('La carpeta temporal está fuera del bot.');
  return actual;
}
async function safeTree(path, root) {
  const stat = await lstat(path);
  if (stat.isSymbolicLink() || !inside(root, await realpath(path))) throw new Error('Ruta temporal no segura.');
  if (stat.isDirectory()) for (const entry of await readdir(path)) await safeTree(join(path, entry), root);
}
async function removeJob(path, root) {
  if (!inside(root, resolve(path))) throw new Error('Ruta fuera de tmp.');
  await safeTree(path, root);
  await rm(path, { recursive: true, force: true });
}
export async function withTempJob(kind, action) {
  if (!['download', 'sticker'].includes(kind)) throw new Error('Tipo de temporal desconocido.');
  const root = await tempRoot(botRoot);
  const path = await mkdtemp(join(root, `${kind}-`));
  active.add(path);
  try {
    await writeFile(join(path, '.owner.json'), JSON.stringify({ app: 'Ironmouse-Bot', pid: process.pid, createdAt: Date.now() }));
    return await action(path);
  } finally {
    try { await removeJob(path, root); } finally { active.delete(path); }
  }
}
function processAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return true;
  try { process.kill(pid, 0); return true; } catch (error) { return error.code !== 'ESRCH'; }
}
export async function cleanupFiles({ root = botRoot, dryRun = false, now = Date.now(), isAlive = processAlive } = {}) {
  const report = { removed: [], skipped: [], errors: [] };
  const temporary = await tempRoot(root);
  for (const entry of await readdir(temporary, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^(download|sticker)-[a-zA-Z0-9]+$/.test(entry.name)) continue;
    const path = join(temporary, entry.name);
    try {
      if (active.has(path) || (await lstat(path)).isSymbolicLink()) { report.skipped.push(entry.name); continue; }
      const markerPath = join(path, '.owner.json');
      if ((await lstat(markerPath)).isSymbolicLink()) throw new Error('Marcador de temporal no seguro.');
      const marker = JSON.parse(await readFile(markerPath, 'utf8'));
      if (marker.app !== 'Ironmouse-Bot' || !Number.isFinite(marker.createdAt) || now - marker.createdAt < cleanupConfig.temporaryMaxAgeMs || isAlive(marker.pid)) {
        report.skipped.push(entry.name); continue;
      }
      await safeTree(path, temporary);
      if (!dryRun) await removeJob(path, temporary);
      report.removed.push(`tmp/${entry.name}`);
    } catch (error) { report.errors.push({ file: entry.name, error: error.code || error.message }); }
  }
  // Explicit allow-list: never scan credentials, dependencies or arbitrary files.
  for (const name of ['test-results.log']) {
    const path = join(resolve(root), name);
    try {
      const stat = await lstat(path);
      if (!stat.isFile() || stat.isSymbolicLink() || now - stat.mtimeMs < cleanupConfig.logMaxAgeMs) continue;
      if (!dryRun) await unlink(path);
      report.removed.push(name);
    } catch (error) { if (error.code !== 'ENOENT') report.errors.push({ file: name, error: error.code || error.message }); }
  }
  return report;
}
export function startCleanup(onResult, onError) {
  let pending = Promise.resolve(), running = false, stopped = false;
  const run = () => {
    if (running || stopped) return;
    running = true;
    pending = cleanupFiles().then(onResult).catch(onError).finally(() => { running = false; });
  };
  run();
  const timer = setInterval(run, cleanupConfig.intervalMs); timer.unref();
  return async () => { stopped = true; clearInterval(timer); await pending; };
}
