import test from 'node:test';
import assert from 'node:assert/strict';
import { hasSession, credentialSaver } from '../src/session.js';
test('reconecta con identidad guardada incluso si registered es false', () => {
  assert.equal(hasSession({ me: { id: '123@s.whatsapp.net' }, registered: false }), true);
  assert.equal(hasSession({ registered: false }), false);
  assert.equal(hasSession({ registered: true }), false);
});
test('guarda en orden y espera al último guardado antes de cerrar', async () => {
  const events = []; let n = 0;
  const saver = credentialSaver(async () => {
    const id = ++n; events.push(`start${id}`);
    await new Promise(resolve => setTimeout(resolve, 10));
    events.push(`end${id}`);
  });
  const first = saver.save(); const second = saver.save();
  await saver.flush(); await Promise.all([first, second]);
  assert.deepEqual(events, ['start1', 'end1', 'start2', 'end2']);
});
