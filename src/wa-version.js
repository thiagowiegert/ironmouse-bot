import { DEFAULT_CONNECTION_CONFIG, fetchLatestWaWebVersion } from 'baileys';
export const bundledVersion = DEFAULT_CONNECTION_CONFIG.version;
const valid = value => Array.isArray(value) && value.length === 3 && value.every(n => Number.isSafeInteger(n) && n >= 0);
let cache;
// Use the bundled protocol normally. Only negotiate a newer one after a 405.
export async function versionAfter405(rejected, dependencies = {}) {
  if (rejected.size >= 3) throw Object.assign(new Error('WhatsApp rechazó tres revisiones del protocolo. Se detuvo la recuperación para evitar un bucle.'), { code: 'WA_VERSION_REJECTED' });
  const fetcher = dependencies.fetcher || fetch;
  const live = dependencies.live || fetchLatestWaWebVersion;
  const accept = v => valid(v) && !rejected.has(v.join('.'));
  if (!dependencies.fetcher && cache && accept(cache)) return cache;
  try {
    const response = await fetcher('https://raw.githubusercontent.com/WhiskeySockets/Baileys/master/src/Defaults/index.ts', { signal: AbortSignal.timeout(12000) });
    if (response.ok) {
      const match = (await response.text()).match(/const\s+version\s*=\s*\[\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\]/);
      const version = match?.slice(1).map(Number);
      if (accept(version)) { if (!dependencies.fetcher) cache = version; return version; }
    }
  } catch { /* Try the live revision when the recommended version is unavailable. */ }
  const result = await live({ signal: AbortSignal.timeout(12000) });
  if (result.isLatest && accept(result.version)) {
    if (!dependencies.fetcher) cache = result.version;
    return result.version;
  }
  throw Object.assign(new Error('WhatsApp rechazó la versión instalada y no se pudo obtener una versión diferente válida. No se modificaron las credenciales.'), { code: 'WA_VERSION_UNAVAILABLE', cause: result.error });
}
