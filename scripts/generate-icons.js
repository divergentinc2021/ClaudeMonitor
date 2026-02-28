/**
 * Generate tray icons programmatically using Canvas.
 * Run: node scripts/generate-icons.js
 *
 * This creates simple colored circle icons for the tray.
 * For production, replace with proper designed icons.
 */

const fs = require('fs');
const path = require('path');

const ICON_DIR = path.join(__dirname, '..', 'assets', 'icons', 'tray');

// Simple PNG generator for colored circles (no dependencies)
// Creates a minimal 32x32 PNG with a colored circle

function createPNG(width, height, r, g, b) {
  // PNG signature
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // color type: RGBA
  ihdr[10] = 0; // compression
  ihdr[11] = 0; // filter
  ihdr[12] = 0; // interlace

  const ihdrChunk = createChunk('IHDR', ihdr);

  // IDAT chunk - raw image data
  const rawData = [];
  const cx = width / 2;
  const cy = height / 2;
  const radius = (width / 2) - 2;
  const innerRadius = radius - 1.5;

  for (let y = 0; y < height; y++) {
    rawData.push(0); // filter byte: None
    for (let x = 0; x < width; x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist <= innerRadius) {
        // Inside the circle - full color
        rawData.push(r, g, b, 255);
      } else if (dist <= radius) {
        // Anti-aliased edge
        const alpha = Math.max(0, Math.min(255, Math.round((radius - dist) * 255 / 1.5)));
        rawData.push(r, g, b, alpha);
      } else {
        // Outside - transparent
        rawData.push(0, 0, 0, 0);
      }
    }
  }

  const rawBuf = Buffer.from(rawData);

  // Compress with zlib (deflate)
  const zlib = require('zlib');
  const compressed = zlib.deflateSync(rawBuf);

  const idatChunk = createChunk('IDAT', compressed);

  // IEND chunk
  const iendChunk = createChunk('IEND', Buffer.alloc(0));

  return Buffer.concat([signature, ihdrChunk, idatChunk, iendChunk]);
}

function createChunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);

  const typeBuffer = Buffer.from(type, 'ascii');
  const crcData = Buffer.concat([typeBuffer, data]);

  const crc = crc32(crcData);
  const crcBuffer = Buffer.alloc(4);
  crcBuffer.writeUInt32BE(crc, 0);

  return Buffer.concat([length, typeBuffer, data, crcBuffer]);
}

function crc32(buf) {
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j++) {
      if (crc & 1) {
        crc = (crc >>> 1) ^ 0xEDB88320;
      } else {
        crc = crc >>> 1;
      }
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

// Color definitions (usage levels)
const colors = {
  green:  { r: 74,  g: 222, b: 128 },
  yellow: { r: 251, g: 191, b: 36  },
  orange: { r: 249, g: 115, b: 22  },
  red:    { r: 239, g: 68,  b: 68  },
};

// Ensure directory exists
fs.mkdirSync(ICON_DIR, { recursive: true });

// Generate icons
for (const [name, color] of Object.entries(colors)) {
  // 32x32 icon (used for both platforms, resized at runtime)
  const png = createPNG(32, 32, color.r, color.g, color.b);
  const outPath = path.join(ICON_DIR, `icon-${name}.png`);
  fs.writeFileSync(outPath, png);
  console.log(`Created: ${outPath}`);
}

console.log('Icon generation complete.');
