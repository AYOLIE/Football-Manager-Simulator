import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const SRC_LOGO =
  'C:/Users/Alexander/.gemini/antigravity/brain/7917ff97-ca4e-4d2a-9d15-c8bbb584748b/.user_uploaded/media_1797811952914_31a6d040.png';
const ROOT = process.cwd();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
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

function decodePngRgba(buffer) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  if (!buffer.subarray(0, 8).equals(sig)) {
    throw new Error('Ungültige PNG-Signatur');
  }

  let offset = 8;
  let width = 0;
  let height = 0;
  let bitDepth = 0;
  let colorType = 0;
  const idatParts = [];

  while (offset < buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    offset += 12 + length;

    if (type === 'IHDR') {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      bitDepth = data[8];
      colorType = data[9];
    } else if (type === 'IDAT') {
      idatParts.push(data);
    } else if (type === 'IEND') {
      break;
    }
  }

  if (bitDepth !== 8 || (colorType !== 6 && colorType !== 2)) {
    throw new Error(`Nicht unterstütztes PNG-Format: bitDepth=${bitDepth}, colorType=${colorType}`);
  }

  const bpp = colorType === 6 ? 4 : 3;
  const stride = width * bpp;
  const raw = zlib.inflateSync(Buffer.concat(idatParts));
  const decoded = Buffer.alloc(height * stride);

  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const rowStart = y * (stride + 1) + 1;
    const dstStart = y * stride;

    for (let x = 0; x < stride; x++) {
      const val = raw[rowStart + x];
      const a = x >= bpp ? decoded[dstStart + x - bpp] : 0;
      const b = y > 0 ? decoded[dstStart - stride + x] : 0;
      const c = y > 0 && x >= bpp ? decoded[dstStart - stride + x - bpp] : 0;
      let out = val;
      if (filter === 1) out = (val + a) & 0xff;
      else if (filter === 2) out = (val + b) & 0xff;
      else if (filter === 3) out = (val + Math.floor((a + b) / 2)) & 0xff;
      else if (filter === 4) out = (val + paethPredictor(a, b, c)) & 0xff;
      decoded[dstStart + x] = out;
    }
  }

  const rgba = Buffer.alloc(width * height * 4);
  for (let i = 0; i < width * height; i++) {
    rgba[i * 4] = decoded[i * bpp];
    rgba[i * 4 + 1] = decoded[i * bpp + 1];
    rgba[i * 4 + 2] = decoded[i * bpp + 2];
    rgba[i * 4 + 3] = bpp === 4 ? decoded[i * bpp + 3] : 255;
  }

  return { width, height, rgba };
}

function encodePngRgba(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });

  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function wrapPngAsIco(pngBuf, size) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type 1 = icon
  header.writeUInt16LE(1, 4); // count

  const entry = Buffer.alloc(16);
  entry[0] = size >= 256 ? 0 : size;
  entry[1] = size >= 256 ? 0 : size;
  entry[2] = 0; // palette
  entry[3] = 0; // reserved
  entry.writeUInt16LE(1, 4); // planes
  entry.writeUInt16LE(32, 6); // bit count
  entry.writeUInt32LE(pngBuf.length, 8);
  entry.writeUInt32LE(22, 12); // offset to image data

  return Buffer.concat([header, entry, pngBuf]);
}

function main() {
  if (!fs.existsSync(SRC_LOGO)) {
    throw new Error(`Quell-Logo nicht gefunden: ${SRC_LOGO}`);
  }
  const srcBuf = fs.readFileSync(SRC_LOGO);
  const { width, height, rgba } = decodePngRgba(srcBuf);

  // Near-white background transparent + compute content bounds
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = rgba[idx];
      const g = rgba[idx + 1];
      const b = rgba[idx + 2];
      const a = rgba[idx + 3];
      if (a > 10 && r >= 250 && g >= 250 && b >= 250) {
        rgba[idx + 3] = 0;
      } else if (a > 10 && r >= 242 && g >= 242 && b >= 242) {
        // soft feather near edge
        const avg = (r + g + b) / 3;
        rgba[idx + 3] = Math.round(a * Math.max(0, (252 - avg) / 10));
      }
      if (rgba[idx + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  const cropW = Math.max(1, maxX - minX + 1);
  const cropH = Math.max(1, maxY - minY + 1);

  function renderCentered(targetSize, maxDraw) {
    const scale = Math.min(maxDraw / cropW, maxDraw / cropH);
    const drawW = Math.round(cropW * scale);
    const drawH = Math.round(cropH * scale);
    const dstX0 = Math.floor((targetSize - drawW) / 2);
    const dstY0 = Math.floor((targetSize - drawH) / 2);
    const out = Buffer.alloc(targetSize * targetSize * 4);

    for (let dy = 0; dy < drawH; dy++) {
      const sy = minY + (dy / Math.max(1, drawH - 1)) * (cropH - 1);
      const y0 = Math.floor(sy);
      const y1 = Math.min(height - 1, y0 + 1);
      const fy = sy - y0;

      for (let dx = 0; dx < drawW; dx++) {
        const sx = minX + (dx / Math.max(1, drawW - 1)) * (cropW - 1);
        const x0 = Math.floor(sx);
        const x1 = Math.min(width - 1, x0 + 1);
        const fx = sx - x0;

        const i00 = (y0 * width + x0) * 4;
        const i10 = (y0 * width + x1) * 4;
        const i01 = (y1 * width + x0) * 4;
        const i11 = (y1 * width + x1) * 4;

        const w00 = (1 - fx) * (1 - fy);
        const w10 = fx * (1 - fy);
        const w01 = (1 - fx) * fy;
        const w11 = fx * fy;

        const a00 = rgba[i00 + 3];
        const a10 = rgba[i10 + 3];
        const a01 = rgba[i01 + 3];
        const a11 = rgba[i11 + 3];
        const a = a00 * w00 + a10 * w10 + a01 * w01 + a11 * w11;

        const outIdx = ((dstY0 + dy) * targetSize + (dstX0 + dx)) * 4;
        if (a > 0.5) {
          const r =
            (rgba[i00] * a00 * w00 +
              rgba[i10] * a10 * w10 +
              rgba[i01] * a01 * w01 +
              rgba[i11] * a11 * w11) /
            a;
          const g =
            (rgba[i00 + 1] * a00 * w00 +
              rgba[i10 + 1] * a10 * w10 +
              rgba[i01 + 1] * a01 * w01 +
              rgba[i11 + 1] * a11 * w11) /
            a;
          const b =
            (rgba[i00 + 2] * a00 * w00 +
              rgba[i10 + 2] * a10 * w10 +
              rgba[i01 + 2] * a01 * w01 +
              rgba[i11 + 2] * a11 * w11) /
            a;
          out[outIdx] = Math.min(255, Math.round(r));
          out[outIdx + 1] = Math.min(255, Math.round(g));
          out[outIdx + 2] = Math.min(255, Math.round(b));
          out[outIdx + 3] = Math.min(255, Math.round(a));
        }
      }
    }
    return out;
  }

  const out256 = renderCentered(256, 216);
  const out512 = renderCentered(512, 432);
  const png256 = encodePngRgba(256, 256, out256);
  const png512 = encodePngRgba(512, 512, out512);
  const icoBuf = wrapPngAsIco(png256, 256);

  const publicDir = path.join(ROOT, 'public');
  const buildDir = path.join(ROOT, 'build');
  fs.mkdirSync(publicDir, { recursive: true });
  fs.mkdirSync(buildDir, { recursive: true });

  fs.writeFileSync(path.join(publicDir, 'logo.png'), png256);
  fs.writeFileSync(path.join(buildDir, 'icon.png'), png512);
  fs.writeFileSync(path.join(buildDir, 'icon.ico'), icoBuf);
  fs.writeFileSync(path.join(publicDir, 'favicon.ico'), icoBuf);

  console.log(
    `Generated icons from ${width}x${height} (cropped ${cropW}x${cropH}) -> 512x512 build/icon.png (${png512.length} B), 256x256 logo/ico (${icoBuf.length} B)`
  );
}

main();
