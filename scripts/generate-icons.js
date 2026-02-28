/**
 * Generate all icons for ClaudeMonitor:
 * - App icon (1024x1024 PNG) → .icns (macOS) + .ico (Windows)
 * - Tray icons (32x32 PNG) in green/yellow/orange/red
 *
 * Run: node scripts/generate-icons.js
 */

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ICONS_DIR = path.join(__dirname, '..', 'assets', 'icons');
const TRAY_DIR = path.join(ICONS_DIR, 'tray');

// ─── PNG helpers ───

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
      crc = (crc & 1) ? (crc >>> 1) ^ 0xEDB88320 : crc >>> 1;
    }
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function encodePNG(width, height, pixels) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 6;  // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const rawData = [];
  for (let y = 0; y < height; y++) {
    rawData.push(0); // filter: None
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      rawData.push(pixels[idx], pixels[idx + 1], pixels[idx + 2], pixels[idx + 3]);
    }
  }

  const compressed = zlib.deflateSync(Buffer.from(rawData), { level: 9 });

  return Buffer.concat([
    signature,
    createChunk('IHDR', ihdr),
    createChunk('IDAT', compressed),
    createChunk('IEND', Buffer.alloc(0)),
  ]);
}

// ─── Drawing primitives ───

function createCanvas(w, h) {
  return new Uint8Array(w * h * 4); // RGBA
}

function setPixel(pixels, w, x, y, r, g, b, a) {
  if (x < 0 || x >= w || y < 0 || y >= w) return;
  const idx = (y * w + x) * 4;
  // Alpha blending
  const srcA = a / 255;
  const dstA = pixels[idx + 3] / 255;
  const outA = srcA + dstA * (1 - srcA);
  if (outA > 0) {
    pixels[idx]     = Math.round((r * srcA + pixels[idx]     * dstA * (1 - srcA)) / outA);
    pixels[idx + 1] = Math.round((g * srcA + pixels[idx + 1] * dstA * (1 - srcA)) / outA);
    pixels[idx + 2] = Math.round((b * srcA + pixels[idx + 2] * dstA * (1 - srcA)) / outA);
    pixels[idx + 3] = Math.round(outA * 255);
  }
}

function fillCircle(pixels, w, cx, cy, radius, r, g, b, a = 255) {
  const r2 = radius * radius;
  for (let y = Math.floor(cy - radius - 1); y <= Math.ceil(cy + radius + 1); y++) {
    for (let x = Math.floor(cx - radius - 1); x <= Math.ceil(cx + radius + 1); x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      const d2 = dx * dx + dy * dy;
      if (d2 <= (radius - 0.8) * (radius - 0.8)) {
        setPixel(pixels, w, x, y, r, g, b, a);
      } else if (d2 <= r2) {
        const edge = Math.max(0, Math.min(1, (radius - Math.sqrt(d2)) / 0.8));
        setPixel(pixels, w, x, y, r, g, b, Math.round(a * edge));
      }
    }
  }
}

function fillArc(pixels, w, cx, cy, outerR, innerR, startAngle, endAngle, r, g, b, a = 255) {
  for (let y = Math.floor(cy - outerR - 1); y <= Math.ceil(cy + outerR + 1); y++) {
    for (let x = Math.floor(cx - outerR - 1); x <= Math.ceil(cx + outerR + 1); x++) {
      const dx = x - cx + 0.5;
      const dy = y - cy + 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < innerR - 0.8 || dist > outerR + 0.8) continue;

      let angle = Math.atan2(-dy, dx); // y-up
      if (angle < 0) angle += Math.PI * 2;

      let inAngle = false;
      if (startAngle <= endAngle) {
        inAngle = angle >= startAngle && angle <= endAngle;
      } else {
        inAngle = angle >= startAngle || angle <= endAngle;
      }
      if (!inAngle) continue;

      // Anti-alias edges
      let alpha = a;
      if (dist > outerR - 0.8) {
        alpha = Math.round(a * Math.max(0, Math.min(1, (outerR - dist) / 0.8)));
      } else if (dist < innerR + 0.8) {
        alpha = Math.round(a * Math.max(0, Math.min(1, (dist - innerR) / 0.8)));
      }
      if (alpha > 0) setPixel(pixels, w, x, y, r, g, b, alpha);
    }
  }
}

function fillRect(pixels, w, x0, y0, rw, rh, r, g, b, a = 255) {
  for (let y = Math.floor(y0); y < Math.ceil(y0 + rh); y++) {
    for (let x = Math.floor(x0); x < Math.ceil(x0 + rw); x++) {
      setPixel(pixels, w, x, y, r, g, b, a);
    }
  }
}

function fillRoundedRect(pixels, w, x0, y0, rw, rh, radius, r, g, b, a = 255) {
  for (let y = Math.floor(y0); y < Math.ceil(y0 + rh); y++) {
    for (let x = Math.floor(x0); x < Math.ceil(x0 + rw); x++) {
      let inside = true;
      const lx = x - x0;
      const ly = y - y0;

      // Check corners
      if (lx < radius && ly < radius) {
        inside = ((lx - radius) ** 2 + (ly - radius) ** 2) <= radius * radius;
      } else if (lx > rw - radius && ly < radius) {
        inside = ((lx - (rw - radius)) ** 2 + (ly - radius) ** 2) <= radius * radius;
      } else if (lx < radius && ly > rh - radius) {
        inside = ((lx - radius) ** 2 + (ly - (rh - radius)) ** 2) <= radius * radius;
      } else if (lx > rw - radius && ly > rh - radius) {
        inside = ((lx - (rw - radius)) ** 2 + (ly - (rh - radius)) ** 2) <= radius * radius;
      }

      if (inside) setPixel(pixels, w, x, y, r, g, b, a);
    }
  }
}

// ─── App Icon (1024x1024) ───

function generateAppIcon(size) {
  const pixels = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const s = size / 1024; // scale factor

  // Background: rounded rect with deep purple gradient (simulated with concentric layers)
  const bgRadius = size * 0.22;
  // Dark purple base
  fillRoundedRect(pixels, size, 0, 0, size, size, bgRadius, 26, 20, 56, 255);
  // Slightly lighter center gradient effect
  fillCircle(pixels, size, cx, cy - size * 0.05, size * 0.5, 42, 30, 80, 80);
  fillCircle(pixels, size, cx, cy + size * 0.1, size * 0.35, 55, 35, 95, 50);

  // Outer gauge track (dark ring)
  const gaugeOuter = size * 0.4;
  const gaugeInner = size * 0.32;
  const gaugeStart = Math.PI * 0.8;  // ~144 degrees from right
  const gaugeEnd = Math.PI * 0.2;    // ~36 degrees from right (wraps around top)

  // Track background
  fillArc(pixels, size, cx, cy + size * 0.02, gaugeOuter, gaugeInner,
    gaugeStart, gaugeEnd, 60, 50, 100, 120);

  // Gauge fill (gradient effect: green to yellow to red)
  const fillPercent = 0.65; // Show ~65% filled for the icon
  const totalAngle = (Math.PI * 2) - (gaugeStart - gaugeEnd);
  const fillAngle = totalAngle * fillPercent;
  const fillEndAngle = gaugeStart + fillAngle;
  const normalizedEnd = fillEndAngle > Math.PI * 2 ? fillEndAngle - Math.PI * 2 : fillEndAngle;

  // Green section (first 50%)
  const greenEnd = gaugeStart + totalAngle * 0.5;
  const greenEndNorm = greenEnd > Math.PI * 2 ? greenEnd - Math.PI * 2 : greenEnd;
  fillArc(pixels, size, cx, cy + size * 0.02, gaugeOuter - s * 2, gaugeInner + s * 2,
    gaugeStart, greenEndNorm, 74, 222, 128, 230);

  // Yellow section (50-65%)
  fillArc(pixels, size, cx, cy + size * 0.02, gaugeOuter - s * 2, gaugeInner + s * 2,
    greenEndNorm, normalizedEnd, 251, 191, 36, 230);

  // Gauge end dots
  const dotR = size * 0.025;
  // Start dot
  const startDotAngle = gaugeStart;
  fillCircle(pixels, size,
    cx + Math.cos(startDotAngle) * (gaugeOuter + gaugeInner) / 2,
    (cy + size * 0.02) - Math.sin(startDotAngle) * (gaugeOuter + gaugeInner) / 2,
    dotR, 74, 222, 128, 255);
  // End dot (current position)
  fillCircle(pixels, size,
    cx + Math.cos(normalizedEnd) * (gaugeOuter + gaugeInner) / 2,
    (cy + size * 0.02) - Math.sin(normalizedEnd) * (gaugeOuter + gaugeInner) / 2,
    dotR * 1.2, 251, 191, 36, 255);

  // Inner highlight ring
  fillArc(pixels, size, cx, cy + size * 0.02, gaugeInner - s * 4, gaugeInner - s * 8,
    gaugeStart, gaugeEnd, 100, 80, 160, 40);

  // Center "C" letter for Claude
  const letterSize = size * 0.2;
  const letterCx = cx;
  const letterCy = cy + size * 0.02;
  const letterR = letterSize * 0.5;
  const letterThick = letterSize * 0.16;

  // Draw "C" as an arc (opening to the right)
  const cStart = Math.PI * 0.3;
  const cEnd = Math.PI * 1.7;
  fillArc(pixels, size, letterCx, letterCy,
    letterR, letterR - letterThick,
    cStart, cEnd,
    230, 225, 240, 255);

  // Small "M" below - simplified as two small bars for "Monitor"
  const mY = letterCy + letterR + size * 0.04;
  const mWidth = size * 0.14;
  const mHeight = size * 0.018;
  fillRoundedRect(pixels, size,
    cx - mWidth / 2, mY, mWidth, mHeight, mHeight / 2,
    180, 170, 210, 180);

  // Tick marks around the gauge
  const numTicks = 12;
  for (let i = 0; i <= numTicks; i++) {
    const t = i / numTicks;
    const tickAngle = gaugeStart + t * totalAngle;
    const isMain = (i % 3 === 0);
    const tickOuter = gaugeOuter + size * 0.025;
    const tickInner = gaugeOuter + (isMain ? size * 0.005 : size * 0.012);

    const cos = Math.cos(tickAngle);
    const sin = Math.sin(tickAngle);
    const tickCy = cy + size * 0.02;

    const x1 = cx + cos * tickInner;
    const y1 = tickCy - sin * tickInner;
    const x2 = cx + cos * tickOuter;
    const y2 = tickCy - sin * tickOuter;

    // Draw tick as small filled area
    const tickW = isMain ? s * 3 : s * 2;
    const steps = 8;
    for (let step = 0; step < steps; step++) {
      const frac = step / steps;
      const px = x1 + (x2 - x1) * frac;
      const py = y1 + (y2 - y1) * frac;
      fillCircle(pixels, size, px, py, tickW,
        isMain ? 200 : 140,
        isMain ? 190 : 130,
        isMain ? 230 : 180,
        isMain ? 200 : 120);
    }
  }

  // Bottom text area: small clock icon hint
  const clockY = cy + size * 0.35;
  const clockR = size * 0.025;
  fillArc(pixels, size, cx, clockY, clockR, clockR - s * 2, 0, Math.PI * 2, 160, 150, 200, 160);
  // Clock hands
  fillRect(pixels, size, cx - s, clockY - clockR * 0.6, s * 2, clockR * 0.6, 160, 150, 200, 200);
  fillRect(pixels, size, cx, clockY - s, clockR * 0.5, s * 2, 160, 150, 200, 200);

  return pixels;
}

// ─── Tray Icons (32x32) ───

function generateTrayIcon(size, stateColor) {
  const pixels = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;
  const s = size / 32;

  // Background circle
  fillCircle(pixels, size, cx, cy, size * 0.45, 40, 30, 70, 255);

  // Gauge arc (background track)
  const outerR = size * 0.42;
  const innerR = size * 0.3;
  const gaugeStart = Math.PI * 0.8;
  const gaugeEnd = Math.PI * 0.2;
  fillArc(pixels, size, cx, cy, outerR, innerR, gaugeStart, gaugeEnd, 70, 55, 110, 180);

  // Gauge fill (colored)
  const { r, g, b, fillPct } = stateColor;
  const totalAngle = (Math.PI * 2) - (gaugeStart - gaugeEnd);
  const fillEndAngle = gaugeStart + totalAngle * fillPct;
  const normalizedEnd = fillEndAngle > Math.PI * 2 ? fillEndAngle - Math.PI * 2 : fillEndAngle;

  fillArc(pixels, size, cx, cy, outerR - s * 0.5, innerR + s * 0.5,
    gaugeStart, normalizedEnd, r, g, b, 240);

  // Center dot
  fillCircle(pixels, size, cx, cy, size * 0.08, r, g, b, 200);

  return pixels;
}

// ─── ICO file format ───

function createICO(pngBuffers) {
  // ICO header: 6 bytes
  const numImages = pngBuffers.length;
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);          // reserved
  header.writeUInt16LE(1, 2);          // type: ICO
  header.writeUInt16LE(numImages, 4);  // count

  // Directory entries: 16 bytes each
  const dirEntries = [];
  let dataOffset = 6 + numImages * 16;

  for (const { width, buffer } of pngBuffers) {
    const entry = Buffer.alloc(16);
    entry[0] = width >= 256 ? 0 : width;  // width (0 = 256)
    entry[1] = width >= 256 ? 0 : width;  // height
    entry[2] = 0;   // color palette
    entry[3] = 0;   // reserved
    entry.writeUInt16LE(1, 4);                // color planes
    entry.writeUInt16LE(32, 6);               // bits per pixel
    entry.writeUInt32LE(buffer.length, 8);    // data size
    entry.writeUInt32LE(dataOffset, 12);      // data offset
    dirEntries.push(entry);
    dataOffset += buffer.length;
  }

  return Buffer.concat([header, ...dirEntries, ...pngBuffers.map(p => p.buffer)]);
}

// ─── Resize helper (simple nearest-neighbor for downscaling) ───

function resizePixels(srcPixels, srcW, dstW) {
  const dstPixels = createCanvas(dstW, dstW);
  const ratio = srcW / dstW;

  for (let y = 0; y < dstW; y++) {
    for (let x = 0; x < dstW; x++) {
      // Sample from center of the source area
      const srcX = Math.min(srcW - 1, Math.floor((x + 0.5) * ratio));
      const srcY = Math.min(srcW - 1, Math.floor((y + 0.5) * ratio));
      const srcIdx = (srcY * srcW + srcX) * 4;
      const dstIdx = (y * dstW + x) * 4;
      dstPixels[dstIdx]     = srcPixels[srcIdx];
      dstPixels[dstIdx + 1] = srcPixels[srcIdx + 1];
      dstPixels[dstIdx + 2] = srcPixels[srcIdx + 2];
      dstPixels[dstIdx + 3] = srcPixels[srcIdx + 3];
    }
  }
  return dstPixels;
}

// ─── Main ───

fs.mkdirSync(TRAY_DIR, { recursive: true });
fs.mkdirSync(ICONS_DIR, { recursive: true });

console.log('Generating app icon (1024x1024)...');
const appIconSize = 1024;
const appIconPixels = generateAppIcon(appIconSize);
const appIconPng = encodePNG(appIconSize, appIconSize, appIconPixels);
fs.writeFileSync(path.join(ICONS_DIR, 'app-icon.png'), appIconPng);
console.log('  Created: app-icon.png');

// Generate ICO (Windows) with multiple sizes
console.log('Generating ICO (Windows)...');
const icoSizes = [16, 32, 48, 64, 128, 256];
const icoPngs = icoSizes.map(size => {
  const resized = resizePixels(appIconPixels, appIconSize, size);
  return { width: size, buffer: encodePNG(size, size, resized) };
});
const icoBuffer = createICO(icoPngs);
fs.writeFileSync(path.join(ICONS_DIR, 'app-icon.ico'), icoBuffer);
console.log('  Created: app-icon.ico');

// Generate ICNS-compatible PNGs for macOS iconutil
console.log('Generating macOS iconset...');
const iconsetDir = path.join(ICONS_DIR, 'app-icon.iconset');
fs.mkdirSync(iconsetDir, { recursive: true });

const icnsSizes = [
  { name: 'icon_16x16.png', size: 16 },
  { name: 'icon_16x16@2x.png', size: 32 },
  { name: 'icon_32x32.png', size: 32 },
  { name: 'icon_32x32@2x.png', size: 64 },
  { name: 'icon_128x128.png', size: 128 },
  { name: 'icon_128x128@2x.png', size: 256 },
  { name: 'icon_256x256.png', size: 256 },
  { name: 'icon_256x256@2x.png', size: 512 },
  { name: 'icon_512x512.png', size: 512 },
  { name: 'icon_512x512@2x.png', size: 1024 },
];

for (const { name, size } of icnsSizes) {
  const resized = size === appIconSize ? appIconPixels : resizePixels(appIconPixels, appIconSize, size);
  const png = encodePNG(size, size, resized);
  fs.writeFileSync(path.join(iconsetDir, name), png);
}
console.log('  Created: app-icon.iconset/');
console.log('  Run: iconutil -c icns assets/icons/app-icon.iconset -o assets/icons/app-icon.icns');

// Generate tray icons
console.log('Generating tray icons...');
const trayStates = {
  green:  { r: 74,  g: 222, b: 128, fillPct: 0.25 },
  yellow: { r: 251, g: 191, b: 36,  fillPct: 0.55 },
  orange: { r: 249, g: 115, b: 22,  fillPct: 0.80 },
  red:    { r: 239, g: 68,  b: 68,  fillPct: 0.95 },
};

for (const [name, color] of Object.entries(trayStates)) {
  const trayPixels = generateTrayIcon(32, color);
  const png = encodePNG(32, 32, trayPixels);
  fs.writeFileSync(path.join(TRAY_DIR, `icon-${name}.png`), png);
  console.log(`  Created: tray/icon-${name}.png`);

  // @2x version
  const trayPixels2x = generateTrayIcon(64, color);
  const png2x = encodePNG(64, 64, trayPixels2x);
  fs.writeFileSync(path.join(TRAY_DIR, `icon-${name}@2x.png`), png2x);
  console.log(`  Created: tray/icon-${name}@2x.png`);
}

console.log('\nIcon generation complete!');
