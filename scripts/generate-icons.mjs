#!/usr/bin/env node
/**
 * Generates standard PWA, Apple Touch, Android Adaptive (maskable), and Favicon
 * icon assets in `public/` from the single square source image `public/app-icon.png`.
 *
 * Zero external dependencies — uses pure Node.js `fs`, `path`, and `zlib`.
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
const SOURCE_PATH = path.join(PUBLIC_DIR, 'app-icon.png');
const PNG_SIGNATURE = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function paethPredictor(a, b, c) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  if (pa <= pb && pa <= pc) return a;
  if (pb <= pc) return b;
  return c;
}

function decodePngToRgba(fileBuffer) {
  if (fileBuffer.length < 24 || !fileBuffer.subarray(0, 8).equals(PNG_SIGNATURE)) {
    throw new Error('Source file public/app-icon.png is not a valid PNG.');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  let interlace = 0;
  const idatChunks = [];

  while (offset + 12 <= fileBuffer.length) {
    const length = fileBuffer.readUInt32BE(offset);
    const type = fileBuffer.subarray(offset + 4, offset + 8).toString('ascii');
    const dataStart = offset + 8;
    const dataEnd = dataStart + length;
    if (dataEnd + 4 > fileBuffer.length) break;
    const chunkData = fileBuffer.subarray(dataStart, dataEnd);

    if (type === 'IHDR') {
      width = chunkData.readUInt32BE(0);
      height = chunkData.readUInt32BE(4);
      bitDepth = chunkData[8];
      colorType = chunkData[9];
      interlace = chunkData[12];
    } else if (type === 'IDAT') {
      idatChunks.push(chunkData);
    } else if (type === 'IEND') {
      break;
    }

    offset = dataEnd + 4;
  }

  if (!width || !height) {
    throw new Error('Missing PNG IHDR metadata in public/app-icon.png.');
  }
  if (width !== height) {
    throw new Error(`public/app-icon.png must be square (found ${width}x${height}).`);
  }
  if (bitDepth !== 8 || interlace !== 0 || ![0, 2, 4, 6].includes(colorType)) {
    throw new Error(
      `Unsupported PNG format in public/app-icon.png (bitDepth=${bitDepth}, colorType=${colorType}, interlace=${interlace}). Use non-interlaced 8-bit RGB/RGBA PNG.`
    );
  }

  const channels = colorType === 6 ? 4 : colorType === 2 ? 3 : colorType === 4 ? 2 : 1;
  const stride = width * channels;
  const inflated = zlib.inflateSync(Buffer.concat(idatChunks));
  const raw = new Uint8Array(height * stride);

  for (let y = 0; y < height; y++) {
    const inRowStart = y * (stride + 1);
    const filter = inflated[inRowStart];
    const outRowStart = y * stride;

    for (let x = 0; x < stride; x++) {
      const val = inflated[inRowStart + 1 + x];
      const a = x >= channels ? raw[outRowStart + x - channels] : 0;
      const b = y > 0 ? raw[outRowStart - stride + x] : 0;
      const c = x >= channels && y > 0 ? raw[outRowStart - stride + x - channels] : 0;

      let decoded = val;
      if (filter === 1) decoded = (val + a) & 0xff;
      else if (filter === 2) decoded = (val + b) & 0xff;
      else if (filter === 3) decoded = (val + Math.floor((a + b) / 2)) & 0xff;
      else if (filter === 4) decoded = (val + paethPredictor(a, b, c)) & 0xff;

      raw[outRowStart + x] = decoded;
    }
  }

  const rgba = new Uint8Array(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    const outIdx = i * 4;
    if (colorType === 6) {
      rgba[outIdx] = raw[outIdx];
      rgba[outIdx + 1] = raw[outIdx + 1];
      rgba[outIdx + 2] = raw[outIdx + 2];
      rgba[outIdx + 3] = raw[outIdx + 3];
    } else if (colorType === 2) {
      const inIdx = i * 3;
      rgba[outIdx] = raw[inIdx];
      rgba[outIdx + 1] = raw[inIdx + 1];
      rgba[outIdx + 2] = raw[inIdx + 2];
      rgba[outIdx + 3] = 255;
    } else if (colorType === 4) {
      const inIdx = i * 2;
      rgba[outIdx] = raw[inIdx];
      rgba[outIdx + 1] = raw[inIdx];
      rgba[outIdx + 2] = raw[inIdx];
      rgba[outIdx + 3] = raw[inIdx + 1];
    } else {
      rgba[outIdx] = raw[i];
      rgba[outIdx + 1] = raw[i];
      rgba[outIdx + 2] = raw[i];
      rgba[outIdx + 3] = 255;
    }
  }

  return { width, height, rgba };
}

function encodeRgbaToPng(width, height, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const scanlines = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    scanlines[rowStart] = 0; // filter 0 (None)
    scanlines.set(rgba.subarray(y * stride, (y + 1) * stride), rowStart + 1);
  }

  const compressed = zlib.deflateSync(scanlines, { level: 9 });
  return Buffer.concat([
    PNG_SIGNATURE,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function resizeRgbaArea(srcRgba, srcW, srcH, dstW, dstH) {
  const dst = new Uint8Array(dstW * dstH * 4);
  const scaleX = srcW / dstW;
  const scaleY = srcH / dstH;

  for (let y = 0; y < dstH; y++) {
    const sy0 = y * scaleY;
    const sy1 = Math.min(srcH, (y + 1) * scaleY);
    const iy0 = Math.floor(sy0);
    const iy1 = Math.min(srcH - 1, Math.floor(sy1 - 1e-6));

    for (let x = 0; x < dstW; x++) {
      const sx0 = x * scaleX;
      const sx1 = Math.min(srcW, (x + 1) * scaleX);
      const ix0 = Math.floor(sx0);
      const ix1 = Math.min(srcW - 1, Math.floor(sx1 - 1e-6));

      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      let weightSum = 0;

      for (let sy = iy0; sy <= iy1; sy++) {
        const wy = Math.min(sy1, sy + 1) - Math.max(sy0, sy);
        if (wy <= 0) continue;
        for (let sx = ix0; sx <= ix1; sx++) {
          const wx = Math.min(sx1, sx + 1) - Math.max(sx0, sx);
          const w = wx * wy;
          if (w <= 0) continue;
          const idx = (sy * srcW + sx) * 4;
          const alpha = srcRgba[idx + 3] / 255;
          r += srcRgba[idx] * alpha * w;
          g += srcRgba[idx + 1] * alpha * w;
          b += srcRgba[idx + 2] * alpha * w;
          a += srcRgba[idx + 3] * w;
          weightSum += w;
        }
      }

      const outIdx = (y * dstW + x) * 4;
      const outA = weightSum > 0 ? a / weightSum : 0;
      const normAlpha = outA > 0 ? outA / 255 : 0;
      dst[outIdx] = normAlpha > 0 ? Math.min(255, Math.round(r / (weightSum * normAlpha))) : 0;
      dst[outIdx + 1] = normAlpha > 0 ? Math.min(255, Math.round(g / (weightSum * normAlpha))) : 0;
      dst[outIdx + 2] = normAlpha > 0 ? Math.min(255, Math.round(b / (weightSum * normAlpha))) : 0;
      dst[outIdx + 3] = Math.min(255, Math.round(outA));
    }
  }
  return dst;
}

function buildMaskableRgba(srcRgba, srcW, srcH, size, safeRatio = 0.76) {
  // Sample top-left pixel as adaptive background color (white/light or dark backdrop)
  const bgR = srcRgba[0];
  const bgG = srcRgba[1];
  const bgB = srcRgba[2];
  const bgA = srcRgba[3] === 0 ? 255 : srcRgba[3];

  const innerSize = Math.round(size * safeRatio);
  const offset = Math.floor((size - innerSize) / 2);
  const inner = resizeRgbaArea(srcRgba, srcW, srcH, innerSize, innerSize);

  const canvas = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const idx = i * 4;
    canvas[idx] = bgR;
    canvas[idx + 1] = bgG;
    canvas[idx + 2] = bgB;
    canvas[idx + 3] = bgA;
  }

  for (let y = 0; y < innerSize; y++) {
    for (let x = 0; x < innerSize; x++) {
      const srcIdx = (y * innerSize + x) * 4;
      const dstIdx = ((y + offset) * size + (x + offset)) * 4;
      const alpha = inner[srcIdx + 3] / 255;
      canvas[dstIdx] = Math.round(inner[srcIdx] * alpha + canvas[dstIdx] * (1 - alpha));
      canvas[dstIdx + 1] = Math.round(inner[srcIdx + 1] * alpha + canvas[dstIdx + 1] * (1 - alpha));
      canvas[dstIdx + 2] = Math.round(inner[srcIdx + 2] * alpha + canvas[dstIdx + 2] * (1 - alpha));
      canvas[dstIdx + 3] = 255;
    }
  }

  return canvas;
}

function buildIcoFromPngBuffers(entries) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type = ICO
  header.writeUInt16LE(entries.length, 4);

  const dirEntries = [];
  let imageOffset = 6 + entries.length * 16;

  for (const entry of entries) {
    const dir = Buffer.alloc(16);
    dir[0] = entry.size >= 256 ? 0 : entry.size;
    dir[1] = entry.size >= 256 ? 0 : entry.size;
    dir[2] = 0;
    dir[3] = 0;
    dir.writeUInt16LE(1, 4);
    dir.writeUInt16LE(32, 6);
    dir.writeUInt32LE(entry.png.length, 8);
    dir.writeUInt32LE(imageOffset, 12);
    dirEntries.push(dir);
    imageOffset += entry.png.length;
  }

  return Buffer.concat([header, ...dirEntries, ...entries.map((e) => e.png)]);
}

function main() {
  if (!fs.existsSync(SOURCE_PATH)) {
    throw new Error('Missing square source icon at public/app-icon.png');
  }

  const sourceBuffer = fs.readFileSync(SOURCE_PATH);
  const { width, height, rgba } = decodePngToRgba(sourceBuffer);

  const targets = [
    { filename: 'pwa-192x192.png', size: 192 },
    { filename: 'pwa-512x512.png', size: 512 },
    { filename: 'apple-touch-icon.png', size: 180 },
  ];

  for (const target of targets) {
    const resized = resizeRgbaArea(rgba, width, height, target.size, target.size);
    const png = encodeRgbaToPng(target.size, target.size, resized);
    fs.writeFileSync(path.join(PUBLIC_DIR, target.filename), png);
  }

  const maskable512 = buildMaskableRgba(rgba, width, height, 512, 0.76);
  fs.writeFileSync(
    path.join(PUBLIC_DIR, 'pwa-maskable-512x512.png'),
    encodeRgbaToPng(512, 512, maskable512)
  );

  const ico32 = encodeRgbaToPng(32, 32, resizeRgbaArea(rgba, width, height, 32, 32));
  const ico48 = encodeRgbaToPng(48, 48, resizeRgbaArea(rgba, width, height, 48, 48));
  fs.writeFileSync(
    path.join(PUBLIC_DIR, 'favicon.ico'),
    buildIcoFromPngBuffers([
      { size: 48, png: ico48 },
      { size: 32, png: ico32 },
    ])
  );

  console.log(
    `Generated standard icons in public/ from public/app-icon.png (${width}x${height}).`
  );
}

main();
