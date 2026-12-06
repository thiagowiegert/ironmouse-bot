import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadCommands } from '../src/command-loader.js';
import { makeHandler } from '../src/handler.js';

test('errores de sintaxis, importación y ejecución no bloquean otros comandos', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ironmouse-commands-'));
  try {
    await writeFile(join(dir, 'package.json'), '{"type":"module"}');
    const files = {
      'syntax.js': 'export default { execute: !!! };',
      'missing.js': "import './does-not-exist.js'; export default {};",
      'broken.js': "export default { description:'fallo', media:true, async execute(){throw new Error('fallo intencional');} };",
      'ping.js': "export default { description:'ping', async execute(ctx){await ctx.reply('pong');} };",
      'validmedia.js': "export default { description:'media', media:true, async execute(ctx){await ctx.reply('media ok');} };",
      'menu.js': "export default { description:'menu', async execute(ctx){await ctx.reply([...ctx.commands.keys()].join(','));} };"
    };
    for (const [file, code] of Object.entries(files)) await writeFile(join(dir, file), code);
    const errors = [];
    const registry = await loadCommands(pathToFileURL(dir + '/'), (label, error) => errors.push(label));
    assert.equal(errors.length, 2);
    assert.ok(registry.failed.has('syntax')); assert.ok(registry.failed.has('missing'));
    const texts = [];
    const handler = makeHandler({ sendMessage: async (_, body) => { if (body.text) texts.push(body.text); } }, async () => {}, { registry });
    let id = 0;
    for (const command of ['syntax', 'broken', 'ping', 'validmedia', 'menu']) {
      await handler({ key: { id: String(++id), remoteJid: 'chat@s.whatsapp.net' }, messageTimestamp: Date.now()/1000, message: { conversation: '#' + command } });
    }
    assert.match(texts[0], /no está disponible/);
    assert.match(texts[1], /No pude completar/);
    assert.equal(texts[2], 'pong'); assert.equal(texts[3], 'media ok');
    assert.ok(texts[4].includes('ping')); assert.ok(!texts[4].includes('syntax'));
  } finally { await rm(dir, { recursive: true, force: true }); }
});
