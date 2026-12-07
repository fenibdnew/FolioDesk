'use strict';

/**
 * Zero-dependency 256x256 PNG application icon generator for FolioDesk.
 * Uses only Node.js built-in `fs`, `path`, and `zlib` modules.
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const WIDTH = 256;
const HEIGHT = 256;

// Precompute IEEE 802.3 CRC-32 lookup table
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buffer) {
  let crc = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) {
    crc = CRC_TABLE[(crc ^ buffer[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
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

function pointInRoundedRect(x, y, left, top, right, bottom, radius) {
  if (x < left || x > right || y < top || y > bottom) return false;
  const rx = Math.max(left + radius, Math.min(x, right - radius));
  const ry = Math.max(top + radius, Math.min(y, bottom - radius));
  const dx = x - rx;
  const dy = y - ry;
  return dx * dx + dy * dy <= radius * radius;
}

function renderIconPixels() {
  const raw = Buffer.alloc((WIDTH * 4 + 1) * HEIGHT);

  // Executive navy & crisp white palette
  const NAVY = [15, 23, 42, 255];       // #0F172A
  const NAVY_EDGE = [30, 41, 59, 255];  // #1E293B
  const WHITE = [255, 255, 255, 255];   // #FFFFFF
  const FOLD = [203, 213, 225, 255];    // #CBD5E1
  const LINE = [51, 65, 85, 255];       // #334155
  const ACCENT = [15, 23, 42, 255];     // #0F172A
  const TRANSPARENT = [0, 0, 0, 0];

  for (let y = 0; y < HEIGHT; y++) {
    const rowStart = y * (WIDTH * 4 + 1);
    raw[rowStart] = 0; // PNG filter type 0 (None)

    for (let x = 0; x < WIDTH; x++) {
      let color = TRANSPARENT;

      // Outer rounded square badge (12..244, radius 48)
      const inOuter = pointInRoundedRect(x, y, 12, 12, 244, 244, 48);
      if (inOuter) {
        const inInner = pointInRoundedRect(x, y, 18, 18, 238, 238, 42);
        color = inInner ? NAVY : NAVY_EDGE;

        // Crisp white executive document sheet centered inside badge
        const docLeft = 68;
        const docRight = 188;
        const docTop = 48;
        const docBottom = 208;
        const foldSize = 36;

        const inDocRect = pointInRoundedRect(x, y, docLeft, docTop, docRight, docBottom, 12);
        const inCutCorner =
          x > docRight - foldSize &&
          y < docTop + foldSize &&
          (x - (docRight - foldSize)) + (docTop + foldSize - y) > foldSize;

        if (inDocRect && !inCutCorner) {
          color = WHITE;

          // Folded corner triangle highlight
          const inFoldTriangle =
            x >= docRight - foldSize &&
            x <= docRight &&
            y >= docTop &&
            y <= docTop + foldSize &&
            (x - (docRight - foldSize)) <= (y - docTop);

          if (inFoldTriangle) {
            color = FOLD;
          }

          // Top header accent bar inside document
          if (x >= 88 && x <= 140 && y >= 82 && y <= 94) {
            color = ACCENT;
          }

          // Clean horizontal typographic rules
          const inLine1 = x >= 88 && x <= 168 && y >= 112 && y <= 121;
          const inLine2 = x >= 88 && x <= 168 && y >= 134 && y <= 143;
          const inLine3 = x >= 88 && x <= 152 && y >= 156 && y <= 165;
          const inLine4 = x >= 88 && x <= 136 && y >= 178 && y <= 185;

          if (inLine1 || inLine2 || inLine3 || inLine4) {
            color = LINE;
          }
        }
      }

      const px = rowStart + 1 + x * 4;
      raw[px] = color[0];
      raw[px + 1] = color[1];
      raw[px + 2] = color[2];
      raw[px + 3] = color[3];
    }
  }

  return raw;
}

function buildPngBuffer() {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(WIDTH, 0);
  ihdr.writeUInt32BE(HEIGHT, 4);
  ihdr[8] = 8; // Bit depth: 8-bit per channel
  ihdr[9] = 6; // Color type: RGBA (Truecolor with alpha)
  ihdr[10] = 0; // Compression: deflate
  ihdr[11] = 0; // Filter: adaptive
  ihdr[12] = 0; // Interlace: none

  const rawPixels = renderIconPixels();
  const compressed = zlib.deflateSync(rawPixels, { level: 9 });

  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function main() {
  const outDir = path.join(__dirname, '..', 'build');
  const outFile = path.join(outDir, 'icon.png');
  fs.mkdirSync(outDir, { recursive: true });
  const pngBuffer = buildPngBuffer();
  fs.writeFileSync(outFile, pngBuffer);
  console.log(`Generated ${WIDTH}x${HEIGHT} PNG icon at ${outFile} (${pngBuffer.length} bytes)`);
}

main();
