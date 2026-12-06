import test from 'node:test';
import assert from 'node:assert/strict';
import { versionAfter405 } from '../src/wa-version.js';
test('405 usa la revisión recomendada y no depende del número de línea del archivo', async () => {
  const result = await versionAfter405(new Set(['2.3000.1']), {
    fetcher: async () => ({ ok: true, text: async () => '\n// moved\nconst version = [2, 3000, 2];' }),
    live: async () => { throw new Error('No debería consultar la revisión live'); }
  });
  assert.deepEqual(result, [2, 3000, 2]);
});
test('si la versión recomendada fue rechazada prueba live verificada', async () => {
  assert.deepEqual(await versionAfter405(new Set(['2.3000.1']), {
    fetcher: async () => ({ ok: true, text: async () => 'const version = [2,3000,1];' }),
    live: async () => ({ isLatest: true, version: [2, 3000, 3] })
  }), [2, 3000, 3]);
});
test('no repite versiones rechazadas ni acepta fallback sin verificar; limita intentos', async () => {
  for (const result of [{ isLatest: false, version: [2,3000,5] }, { isLatest: true, version: [2,3000,1] }]) {
    await assert.rejects(versionAfter405(new Set(['2.3000.1']), {
      fetcher: async () => { throw new Error('offline'); }, live: async () => result
    }), { code: 'WA_VERSION_UNAVAILABLE' });
  }
  await assert.rejects(versionAfter405(new Set(['a','b','c'])), { code: 'WA_VERSION_REJECTED' });
});
