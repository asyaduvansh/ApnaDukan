/**
 * scripts/generate-icons.mjs
 *
 * Generates the PWA app icons as real PNG files — with NO image library, just
 * Node's built-in zlib. We hand-encode a small PNG (emerald tile + a white
 * shopping-bag glyph) at the sizes a PWA needs. Run it with:
 *
 *   npm run icons:generate
 *
 * The output (public/icons/*.png) is committed so deploys don't need to run this.
 * Re-run it if you want to tweak the icon. The brand colour here is a TECHNICAL
 * constant (not a business value the owner edits), so it lives in code.
 */

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

// Brand colours (emerald-600 background, white glyph).
const BG = [5, 150, 105]; // #059669
const FG = [255, 255, 255];

// --- Minimal PNG encoder ----------------------------------------------------

// CRC-32 (needed for each PNG chunk).
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// Build one PNG chunk: length + type + data + CRC.
function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

// Encode an RGBA pixel buffer into a PNG (8-bit, colour type 6 = RGBA).
function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  // 10,11,12 = compression/filter/interlace = 0

  // Raw image data: each row prefixed with a filter byte (0 = none).
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, y * stride + stride);
  }

  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// --- The icon drawing --------------------------------------------------------

// Rounded-rectangle hit test in normalised [0,1] coordinates.
function inRoundedRect(u, v, x0, y0, x1, y1, r) {
  if (u < x0 || u > x1 || v < y0 || v > y1) return false;
  // Check the four corner circles.
  const corners = [
    [x0 + r, y0 + r],
    [x1 - r, y0 + r],
    [x0 + r, y1 - r],
    [x1 - r, y1 - r],
  ];
  for (const [cx, cy] of corners) {
    const insideCornerBox =
      (u < x0 + r || u > x1 - r) && (v < y0 + r || v > y1 - r);
    if (insideCornerBox && Math.hypot(u - cx, v - cy) > r) {
      // Only reject if we're in THIS corner's box.
      if (Math.abs(u - cx) <= r && Math.abs(v - cy) <= r) return false;
    }
  }
  return true;
}

// Is the normalised point part of the white shopping-bag glyph?
function isGlyph(u, v) {
  // Bag body (rounded rectangle).
  const body = inRoundedRect(u, v, 0.3, 0.42, 0.7, 0.76, 0.06);
  // Bag handle: an arch above the body (ring segment, upper half only).
  const d = Math.hypot(u - 0.5, v - 0.44);
  const handle = v <= 0.45 && d >= 0.075 && d <= 0.12;
  return body || handle;
}

// Render one square icon of the given pixel size into an RGBA buffer.
function renderIcon(size) {
  const rgba = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5) / size;
      const v = (y + 0.5) / size;
      const [r, g, b] = isGlyph(u, v) ? FG : BG;
      const i = (y * size + x) * 4;
      rgba[i] = r;
      rgba[i + 1] = g;
      rgba[i + 2] = b;
      rgba[i + 3] = 255; // fully opaque (good for maskable icons)
    }
  }
  return encodePng(size, size, rgba);
}

// --- Write the files ---------------------------------------------------------

const outDir = join(process.cwd(), 'public', 'icons');
mkdirSync(outDir, { recursive: true });

// The sizes a PWA + iOS + favicon need.
const targets = [
  { name: 'icon-192.png', size: 192 },
  { name: 'icon-512.png', size: 512 },
  { name: 'apple-touch-icon.png', size: 180 },
  { name: 'favicon-32.png', size: 32 },
];

for (const t of targets) {
  writeFileSync(join(outDir, t.name), renderIcon(t.size));
  console.log(`  • public/icons/${t.name} (${t.size}px)`);
}
console.log('✅ Icons generated.');
