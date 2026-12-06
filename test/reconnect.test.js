import test from 'node:test';
import assert from 'node:assert/strict';
import { reconnectPlan } from '../src/reconnect.js';
test('sesiones vinculadas siguen intentando tras cortes temporales con espera limitada', () => {
  for (const code of [428, 408, 503]) {
    assert.equal(reconnectPlan(code, 10, true).retry, true);
    assert.equal(reconnectPlan(code, 100, true).delay, 60000);
    assert.equal(reconnectPlan(code, 1, true).delay, 2000);
  }
});
test('no insiste con sesiones inválidas ni con vinculaciones fallidas', () => {
  for (const code of [401, 440, 500, 403]) assert.equal(reconnectPlan(code, 1, true).retry, false);
  assert.equal(reconnectPlan(428, 4, false).retry, false);
  assert.equal(reconnectPlan(999, 4, true).retry, false);
  assert.equal(reconnectPlan(515, 1, true).delay, 1000);
});
