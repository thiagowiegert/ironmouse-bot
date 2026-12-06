import { cleanupFiles } from './cleanup.js';
const dryRun = process.argv.includes('--ver');
try {
  const result = await cleanupFiles({ dryRun });
  console.log(dryRun ? 'Vista previa: no se borró nada.' : 'Limpieza terminada.');
  console.log(`${result.removed.length} elementos ${dryRun ? 'para eliminar' : 'eliminados'}.`);
  for (const file of result.removed) console.log('  ' + file);
  console.log(`${result.skipped.length} temporales recientes o en uso conservados.`);
  for (const item of result.errors) console.error(`No se tocó ${item.file}: ${item.error}`);
} catch (error) { console.error('No se pudo limpiar:', error.message); process.exitCode = 1; }
