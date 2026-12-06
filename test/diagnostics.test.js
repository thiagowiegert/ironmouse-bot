import test from 'node:test';
import assert from 'node:assert/strict';
import { errorDetails, messageShape } from '../src/diagnostics.js';
import { quoteContext } from '../src/commands.js';

test('diagnóstico conserva error completo y stderr sin exponer URLs o tokens', () => {
  const error = Object.assign(new Error('Error FFmpeg ' + 'x'.repeat(300)), {
    code: 'ENOENT', stderr: 'Missing stream\nhttps://example.com/private?token=abc\nmediaKey=abc123'
  });
  const details = errorDetails(error);
  assert.ok(details.message.length > 300);
  assert.match(details.stack, /diagnostics.test.js/);
  assert.match(details.stderr, /Missing stream/);
  assert.doesNotMatch(details.stderr, /example.com|abc123/);
});
test('estructura permite ver campos de la cita sin contenido ni credenciales', () => {
  const shape = messageShape({ message: { extendedTextMessage: { text: 'privado', contextInfo: { stanzaId: 'id-privado', mediaKey: Buffer.from('secret') } } } });
  const output = JSON.stringify(shape);
  assert.match(output, /stanzaId/); assert.match(output, /contextInfo/);
  assert.doesNotMatch(output, /privado|secret/);
});
test('detecta referencias en contenedor externo o mensaje raíz', () => {
  assert.equal(quoteContext({ message: { extendedTextMessage: { text: '#saud' } }, contextInfo: { stanzaId: 'root-ref' } }).stanzaId, 'root-ref');
  assert.equal(quoteContext({ ephemeralMessage: { contextInfo: { stanzaId: 'wrapper-ref' }, message: { extendedTextMessage: { text: '#saud' } } } }).stanzaId, 'wrapper-ref');
  assert.deepEqual(quoteContext({ extendedTextMessage: { text: '#saud' } }), {});
});
