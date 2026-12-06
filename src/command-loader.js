import { readdir } from 'node:fs/promises';
import { logError } from './diagnostics.js';

export async function loadCommands(directory = new URL('./commands/', import.meta.url), report = logError) {
  const commands = new Map();
  const failed = new Set();
  let files;
  try { files = await readdir(directory); }
  catch (error) { report('Carpeta de comandos', error); return { commands, failed }; }
  for (const file of files.sort()) {
    if (!/^[a-z0-9_-]+\.js$/.test(file) || file.startsWith('_')) continue;
    const name = file.slice(0, -3);
    try {
      const { default: command } = await import(new URL(file, directory).href);
      if (!command || typeof command.execute !== 'function' || typeof command.description !== 'string') {
        throw new Error('El archivo debe exportar default con description y execute(ctx).');
      }
      commands.set(name, { ...command, name });
    } catch (error) {
      failed.add(name);
      report(`No se cargó #${name} (${file}); los demás comandos siguen disponibles`, error);
    }
  }
  return { commands, failed };
}
