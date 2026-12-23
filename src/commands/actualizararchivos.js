import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { writeFile } from 'node:fs/promises';

export default {
  description: 'Recarga los archivos locales reiniciando el bot',
  ownerOnly: true,
  async execute(ctx) {
    await ctx.reply('✅ Archivos locales actualizados. El bot se reiniciará ahora automáticamente.');
    await writeFile('auth/restart-notice.json', JSON.stringify({ jid: ctx.jid, key: ctx.message.key, createdAt: Date.now() }));
    // Arranca otra instancia después de que la actual libere auth/bot.lock.
    setTimeout(() => {
      const script = process.platform === 'win32' ? 'INICIAR.cmd' : 'iniciar.sh';
      const cmdFile = fileURLToPath(new URL('../../' + script, import.meta.url));
      spawn(process.platform === 'win32' ? cmdFile : 'sh', process.platform === 'win32' ? [] : [cmdFile],
        { cwd: dirname(cmdFile), detached: true, stdio: 'ignore', shell: process.platform === 'win32' }).unref();
      process.emit('SIGINT');
    }, 1200).unref();
  }
};

