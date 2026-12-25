import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const iconsDir = path.resolve(import.meta.dirname, "../src-tauri/icons");
fs.mkdirSync(iconsDir, { recursive: true });

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const t = Buffer.from(type, "ascii");
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.concat([t, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(crcBuf), 0);
  return Buffer.concat([len, t, data, crc]);
}

function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function renderNexusPng(size) {
  const raw = Buffer.alloc(size * (1 + size * 4));
  const r = size * 0.24;
  const stroke = size * 0.088;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (1 + size * 4);
    raw[rowStart] = 0;
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / size;
      const py = (y + 0.5) / size;

      const qx = Math.abs(x + 0.5 - size / 2) - (size / 2 - r - 0.5);
      const qy = Math.abs(y + 0.5 - size / 2) - (size / 2 - r - 0.5);
      const rectSdf = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
      const bgAlpha = Math.max(0, Math.min(1, 0.5 - rectSdf));

      // Prussian Cobalt Atlas gradient
      const t = px * 0.4 + py * 0.6;
      let cr = Math.round(22 + (8 - 22) * t);
      let cg = Math.round(52 + (19 - 52) * t);
      let cb = Math.round(112 + (38 - 112) * t);

      if (rectSdf > -size * 0.045 && rectSdf < 0) {
        cr = Math.min(255, cr + 58);
        cg = Math.min(255, cg + 68);
        cb = Math.min(255, cb + 96);
      }

      const dLeft = distToSegment(px, py, 0.29, 0.72, 0.29, 0.28) * size;
      const dDiag = distToSegment(px, py, 0.29, 0.28, 0.71, 0.72) * size;
      const dRight = distToSegment(px, py, 0.71, 0.72, 0.71, 0.28) * size;
      const glyphDist = Math.min(dLeft, dDiag, dRight) - stroke * 0.5;
      const glyphAlpha = Math.max(0, Math.min(1, 0.5 - glyphDist));

      const dotDist = Math.hypot(px - 0.72, py - 0.25) * size - size * 0.07;
      const dotAlpha = Math.max(0, Math.min(1, 0.5 - dotDist));

      // Warm cream "N" (#f4ebd9)
      cr = cr * (1 - glyphAlpha) + 244 * glyphAlpha;
      cg = cg * (1 - glyphAlpha) + 235 * glyphAlpha;
      cb = cb * (1 - glyphAlpha) + 217 * glyphAlpha;

      // Sky-cobalt orbital signal dot (#88b0ff)
      cr = cr * (1 - dotAlpha) + 136 * dotAlpha;
      cg = cg * (1 - dotAlpha) + 176 * dotAlpha;
      cb = cb * (1 - dotAlpha) + 255 * dotAlpha;

      const idx = rowStart + 1 + x * 4;
      raw[idx] = Math.round(cr);
      raw[idx + 1] = Math.round(cg);
      raw[idx + 2] = Math.round(cb);
      raw[idx + 3] = Math.round(bgAlpha * 255);
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const idat = zlib.deflateSync(raw);
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([sig, pngChunk("IHDR", ihdr), pngChunk("IDAT", idat), pngChunk("IEND", Buffer.alloc(0))]);
}

function buildIco(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // icon type
  header.writeUInt16LE(entries.length, 4);

  const dir = Buffer.alloc(16 * entries.length);
  let offset = 6 + dir.length;
  const payloads = [];

  for (let i = 0; i < entries.length; i++) {
    const { size, png } = entries[i];
    const base = i * 16;
    dir[base] = size >= 256 ? 0 : size;
    dir[base + 1] = size >= 256 ? 0 : size;
    dir[base + 2] = 0;
    dir[base + 3] = 0;
    dir.writeUInt16LE(1, base + 4); // planes
    dir.writeUInt16LE(32, base + 6); // bpp
    dir.writeUInt32LE(png.length, base + 8);
    dir.writeUInt32LE(offset, base + 12);
    payloads.push(png);
    offset += png.length;
  }

  return Buffer.concat([header, dir, ...payloads]);
}

const p16 = renderNexusPng(16);
const p32 = renderNexusPng(32);
const p48 = renderNexusPng(48);
const p128 = renderNexusPng(128);
const p256 = renderNexusPng(256);

fs.writeFileSync(path.join(iconsDir, "32x32.png"), p32);
fs.writeFileSync(path.join(iconsDir, "128x128.png"), p128);
fs.writeFileSync(path.join(iconsDir, "128x128@2x.png"), p256);
fs.writeFileSync(path.join(iconsDir, "icon.png"), p256);
fs.writeFileSync(
  path.join(iconsDir, "icon.ico"),
  buildIco([
    { size: 16, png: p16 },
    { size: 32, png: p32 },
    { size: 48, png: p48 },
    { size: 256, png: p256 },
  ])
);

console.log(`Generated Windows .ico & PNG icons in ${iconsDir}`);
