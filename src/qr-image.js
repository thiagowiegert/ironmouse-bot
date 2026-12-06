import { createRequire } from 'node:module';
import sharp from 'sharp';
const require = createRequire(import.meta.url);
// Use the QR encoder already bundled with the installed qrcode-terminal package.
const QRCode = require('qrcode-terminal/vendor/QRCode');
const levels = require('qrcode-terminal/vendor/QRCode/QRErrorCorrectLevel');
export async function qrImage(value) {
  const qr = new QRCode(-1, levels.M);
  qr.addData(value); qr.make();
  const count = qr.getModuleCount(), border = 4, size = count + border * 2;
  const pixels = Buffer.alloc(size * size, 255);
  for (let y = 0; y < count; y++) for (let x = 0; x < count; x++) {
    if (qr.isDark(y, x)) pixels[(y + border) * size + x + border] = 0;
  }
  return sharp(pixels, { raw: { width: size, height: size, channels: 1 } })
    .resize(size * 6, size * 6, { kernel: 'nearest' }).png().toBuffer();
}
