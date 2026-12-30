/**
 * Generates crisp WCHECK PNG icons using pure Node.js (zero dependencies).
 * Draws a rounded gradient tile, glowing sun disc, soft layered cloud, and raindrops.
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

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
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crc]);
}

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function blendOver(dst, srcR, srcG, srcB, srcA) {
  const a = Math.max(0, Math.min(1, srcA));
  dst[0] = lerp(dst[0], srcR, a);
  dst[1] = lerp(dst[1], srcG, a);
  dst[2] = lerp(dst[2], srcB, a);
  dst[3] = Math.min(255, dst[3] + a * (255 - dst[3]));
}

function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdCircle(px, py, cx, cy, r) {
  return Math.hypot(px - cx, py - cy) - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function renderIcon(size, maskable = false) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  const scale = size / 512;

  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter none
    for (let x = 0; x < size; x++) {
      const px = (x + 0.5) / scale;
      const py = (y + 0.5) / scale;
      const pxCol = [0, 0, 0, 0];

      // Background gradient (#0ea5e9 -> #2563eb -> #0f172a)
      const gT = (px / 512) * 0.45 + (py / 512) * 0.55;
      let bgR, bgG, bgB;
      if (gT < 0.5) {
        const t = gT / 0.5;
        bgR = lerp(14, 37, t);
        bgG = lerp(165, 99, t);
        bgB = lerp(233, 235, t);
      } else {
        const t = (gT - 0.5) / 0.5;
        bgR = lerp(37, 15, t);
        bgG = lerp(99, 23, t);
        bgB = lerp(235, 42, t);
      }

      const dBox = maskable ? -10 : sdRoundedBox(px, py, 256, 256, 256, 256, 112);
      const boxAlpha = 1 - smoothstep(-1.5, 1.5, dBox);
      if (boxAlpha > 0) {
        blendOver(pxCol, bgR, bgG, bgB, boxAlpha);

        // Soft top sheen
        const sheen = Math.max(0, 1 - py / 260) * 0.14;
        blendOver(pxCol, 186, 230, 253, sheen * boxAlpha);

        // Sun glow
        const dSun = sdCircle(px, py, 330, 184, 74);
        if (dSun < 90) {
          const glow = Math.pow(Math.max(0, 1 - (dSun + 40) / 130), 2) * 0.45;
          blendOver(pxCol, 253, 224, 71, glow * boxAlpha);
        }

        // Sun disc
        const sunAlpha = 1 - smoothstep(-2, 2, dSun);
        if (sunAlpha > 0) {
          const st = Math.max(0, Math.min(1, (py - 110) / 148));
          blendOver(pxCol, lerp(254, 249, st), lerp(240, 115, st), lerp(138, 22, st), sunAlpha * boxAlpha);
        }

        // Cloud (union of circles + rounded base)
        const dC1 = sdCircle(px, py, 200, 286, 68);
        const dC2 = sdCircle(px, py, 282, 252, 82);
        const dC3 = sdCircle(px, py, 358, 288, 62);
        const dBase = sdRoundedBox(px, py, 258, 314, 152, 42, 40);
        const dCloud = Math.min(dC1, dC2, dC3, dBase);

        // Soft shadow under cloud
        const dShadow = Math.min(
          sdCircle(px, py - 14, 200, 286, 68),
          sdCircle(px, py - 14, 282, 252, 82),
          sdCircle(px, py - 14, 358, 288, 62),
          sdRoundedBox(px, py - 14, 258, 314, 152, 42, 40),
        );
        if (dShadow < 28 && dCloud > 0) {
          const sa = Math.pow(1 - Math.max(0, dShadow) / 28, 2) * 0.28;
          blendOver(pxCol, 15, 23, 42, sa * boxAlpha);
        }

        const cloudAlpha = 1 - smoothstep(-2, 2, dCloud);
        if (cloudAlpha > 0) {
          const ct = Math.max(0, Math.min(1, (py - 180) / 180));
          blendOver(pxCol, lerp(255, 210, ct), lerp(255, 224, ct), lerp(255, 240, ct), cloudAlpha * boxAlpha);
        }

        // Raindrops
        const drops = [
          [194, 390, 178, 424],
          [260, 390, 244, 424],
          [326, 390, 310, 424],
        ];
        for (const [ax, ay, bx, by] of drops) {
          const dd = sdSegment(px, py, ax, ay, bx, by) - 10;
          const da = 1 - smoothstep(-1.5, 1.5, dd);
          if (da > 0) {
            blendOver(pxCol, 125, 211, 252, da * boxAlpha);
          }
        }
      }

      const idx = rowStart + 1 + x * 4;
      raw[idx] = Math.round(pxCol[0]);
      raw[idx + 1] = Math.round(pxCol[1]);
      raw[idx + 2] = Math.round(pxCol[2]);
      raw[idx + 3] = Math.round(pxCol[3]);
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

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

const outDir = path.join(__dirname, '..', 'public', 'icons');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'icon-192.png'), renderIcon(192, false));
fs.writeFileSync(path.join(outDir, 'icon-512.png'), renderIcon(512, false));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), renderIcon(180, true));
console.log('Generated PNG icons in', outDir);
