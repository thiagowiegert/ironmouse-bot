import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import { writeFile } from 'node:fs/promises';

export default {
  description: 'Recarga los archivos locales reiniciando el bot',
  ownerOnly: true,
  async execute(ctx) {
    await ctx.reply('✅ Archivos locales actualizados. El bot se reiniciará ahora automáticamente.');
    await writeFile('auth/restart-notice.json', JSON.stringify({ jid: ctx.jid, createdAt: Date.now() }));
    // Arranca otra instancia después de que la actual libere auth/bot.lock.
    setTimeout(() => {
      const cmdFile = fileURLToPath(new URL('../../INICIAR.cmd', import.meta.url));
      const shell = process.env.ComSpec || 'cmd.exe';
      spawn(shell, ['/c', `start "" "${cmdFile}"`], { cwd: dirname(cmdFile), detached: true, stdio: 'ignore', windowsHide: false }).unref();
      process.emit('SIGINT');
    }, 1200).unref();
  }
};

