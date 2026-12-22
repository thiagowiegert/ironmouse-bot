import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';

export default {
  description: 'Recarga los archivos locales reiniciando el bot',
  ownerOnly: true,
  async execute(ctx) {
    await ctx.reply('Recargando los archivos locales y reiniciando…');
    // Arranca otra instancia después de que la actual libere auth/bot.lock.
    setTimeout(() => {
      const cmdFile = fileURLToPath(new URL('../../INICIAR.cmd', import.meta.url));
      const shell = process.env.ComSpec || 'cmd.exe';
      spawn(shell, ['/c', 'start', 'Ironmouse-Bot', cmdFile], { cwd: dirname(cmdFile), detached: true, stdio: 'ignore', windowsHide: false }).unref();
      process.emit('SIGINT');
    }, 1200).unref();
  }
};

