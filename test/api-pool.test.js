import test from 'node:test';
import assert from 'node:assert/strict';
import { tryApis } from '../src/api-pool.js';

test('APIs: ambos órdenes, éxito inmediato, agotamiento y registro sin modificar', async () => {
  for (const random of [() => 0, () => 0.99]) {
    const providers = ['a', 'b'];
    const calls = [];
    const result = await tryApis(providers, async provider => {
      calls.push(provider);
      if (calls.length === 1) throw new Error('fallo');
      return provider;
    }, random);
    assert.deepEqual(calls, random() === 0 ? ['b', 'a'] : ['a', 'b']);
    assert.equal(result, calls[1]);
    assert.deepEqual(providers, ['a', 'b']);
  }
  let count = 0;
  await tryApis(['a', 'b'], async () => { count++; });
  assert.equal(count, 1);
  count = 0;
  await assert.rejects(tryApis(['a', 'b'], async () => { count++; throw new Error('fallo'); }));
  assert.equal(count, 2);
  await assert.rejects(tryApis([], async () => assert.fail()), /Configura/);
});
