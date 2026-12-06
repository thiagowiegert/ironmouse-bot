import { fileURLToPath } from 'node:url';

if (process.platform !== 'win32') {
  console.error('Ironmouse-Bot solo funciona en Windows. Abre INICIAR.cmd.');
  process.exit(1);
}
process.chdir(fileURLToPath(new URL('.', import.meta.url)));
if (Number(process.versions.node.split('.')[0]) < 24) {
  console.error('Ironmouse-Bot requiere Node.js 24 o posterior.');
  process.exit(1);
}
const command = process.argv[2] || 'start';
const actions = {
  start: ['./src/index.js'], qr: ['./src/index.js', '--qr'],
  code: ['./src/index.js', '--code'], new: ['./src/index.js', '--new'],
  doctor: ['./src/platform-check.js'], diagnose: ['./src/connection-check.js'],
  clean: ['./src/cleanup-cli.js']
};
if (!actions[command]) {
  console.error('Abre INICIAR.cmd, INICIAR-QR.cmd o INICIAR-CODIGO.cmd.');
  process.exit(1);
}
const [module, ...flags] = actions[command];
process.argv = [process.argv[0], process.argv[1], ...flags, ...process.argv.slice(3)];
await import(module);
