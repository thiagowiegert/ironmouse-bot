import test from 'node:test';
import assert from 'node:assert/strict';
import { mainBotInGroup } from '../src/subbot-group-guard.js';
import { makeHandler } from '../src/handler.js';

test('detecta el principal por teléfono o LID y vuelve a comprobar cambios', async () => {
  let participants = [{ id: '123@lid' }];
  const socket = { groupMetadata: async () => ({ participants }) };
  const identity = () => ({ id: '555:2@s.whatsapp.net', lid: '123:1@lid' });
  assert.equal(await mainBotInGroup(socket, 'g@g.us', identity), true);
  participants = [{ id: '999@lid', phoneNumber: '555@s.whatsapp.net' }];
  assert.equal(await mainBotInGroup(socket, 'g@g.us', identity), true);
  participants = [{ id: '777@s.whatsapp.net' }];
  assert.equal(await mainBotInGroup(socket, 'g@g.us', identity), false);
  socket.groupMetadata = async () => { throw new Error('offline'); };
  assert.equal(await mainBotInGroup(socket, 'g@g.us', identity), true);
});

test('subbot guarda silencio completo en grupo compartido, no afecta privado ni principal', async () => {
  for (const [isSubBot, group, present] of [[true, true, true], [true, true, false], [true, false, true], [false, true, true]]) {
    const calls = []; let checks = 0;
    const socket = { sendMessage: async (_, body) => calls.push(body) };
    const handler = makeHandler(socket, async () => {}, {
      isSubBot, shouldIgnoreGroup: async () => { checks++; return present; },
      registry: Promise.resolve({ commands: new Map([['test', { execute: async ({ reply }) => reply('ok') }]]), failed: new Set() })
    });
    await handler({ key: { id: '1', remoteJid: group ? 'g@g.us' : '555@s.whatsapp.net', participant: '555@s.whatsapp.net' }, messageTimestamp: Date.now()/1000, message: { conversation: '#test' } });
    assert.equal(checks, isSubBot && group ? 1 : 0);
    assert.equal(calls.length, isSubBot && group && present ? 0 : 3);
  }
});
