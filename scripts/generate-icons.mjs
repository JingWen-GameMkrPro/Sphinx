import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

function crc32(buf) {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

/**
 * Generates a crisp Swiss-minimalist monochrome icon:
 * White square inside sharp black border with geometric 'S' glyph.
 */
function createMonochromeIconPng(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const border = Math.max(1, Math.round(size * 0.08));

  // 5x7 bitmap for crisp 'S'
  const glyph = [
    '11111',
    '10000',
    '10000',
    '11111',
    '00001',
    '00001',
    '11111',
  ];

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0; // filter: None
    for (let x = 0; x < size; x++) {
      const px = rowStart + 1 + x * 4;
      const isOuterBorder =
        x < border || x >= size - border || y < border || y >= size - border;

      // Map center region to 5x7 glyph
      const padX = Math.floor(size * 0.28);
      const padY = Math.floor(size * 0.22);
      const innerW = Math.max(1, size - padX * 2);
      const innerH = Math.max(1, size - padY * 2);
      let isGlyph = false;
      if (x >= padX && x < size - padX && y >= padY && y < size - padY) {
        const gx = Math.min(4, Math.floor(((x - padX) / innerW) * 5));
        const gy = Math.min(6, Math.floor(((y - padY) / innerH) * 7));
        isGlyph = glyph[gy][gx] === '1';
      }

      const isForeground = isOuterBorder || isGlyph;
      const c = isForeground ? 250 : 10;
      raw[px] = c;
      raw[px + 1] = c;
      raw[px + 2] = c;
      raw[px + 3] = 255;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const iconsDir = path.resolve('public/icons');
fs.mkdirSync(iconsDir, { recursive: true });
for (const size of [16, 48, 128]) {
  fs.writeFileSync(path.join(iconsDir, `icon${size}.png`), createMonochromeIconPng(size));
}
console.log('Generated Swiss-minimalist icons: 16, 48, 128');
