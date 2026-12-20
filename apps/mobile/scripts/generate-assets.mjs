// Generates DentalCare AI launcher icons and splash screens for the Android project.
// Usage: npm run assets   (requires the Capacitor Android project to exist)
import sharp from 'sharp';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import fs from 'node:fs/promises';

const here = path.dirname(fileURLToPath(import.meta.url));
const resDir = path.resolve(here, '..', 'android', 'app', 'src', 'main', 'res');

const TOOTH_PATH =
  'M32 9c-6 0-9 3-14 3-7 0-11 5-11 13 0 8 4 13 6 21 2 7 3 11 6 11 4 0 4-9 6-15 1-4 3-6 7-6s6 2 7 6c2 6 2 15 6 15 3 0 4-4 6-11 2-8 6-13 6-21 0-8-4-13-11-13-5 0-8-3-14-3z';
const SHINE_PATH = 'M24 22c3-2 7-2 10-1';

const defs = `
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#14b8a6"/>
      <stop offset="1" stop-color="#0f766e"/>
    </linearGradient>
  </defs>`;

function toothGroup(scale, cx, cy, withShine = true) {
  const size = 64 * scale;
  const x = cx - size / 2;
  const y = cy - size / 2;
  return `<g transform="translate(${x} ${y}) scale(${scale})">
    <path d="${TOOTH_PATH}" fill="#ffffff"/>
    ${withShine ? `<path d="${SHINE_PATH}" fill="none" stroke="#99f6e4" stroke-width="2.4" stroke-linecap="round" opacity="0.9"/>` : ''}
  </g>`;
}

function fullIconSvg(size, shape) {
  const bg = shape === 'round' ? `<circle cx="256" cy="256" r="256" fill="url(#bg)"/>` : `<rect width="512" height="512" rx="112" fill="url(#bg)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 512 512">
    ${defs}${bg}
    ${toothGroup(3.9, 256, 250)}
  </svg>`;
}

function foregroundSvg(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 432 432">
    ${toothGroup(3.3, 216, 212)}
  </svg>`;
}

function splashSvg(width, height) {
  const min = Math.min(width, height);
  const scale = (min * 0.26) / 64;
  const cy = height * 0.44;
  const fontSize = Math.max(18, Math.round(min * 0.062));
  const textY = cy + (64 * scale) / 2 + fontSize * 1.35;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
    ${defs}
    <rect width="${width}" height="${height}" fill="url(#bg)"/>
    <circle cx="${width / 2}" cy="${cy}" r="${min * 0.25}" fill="#ffffff" opacity="0.08"/>
    ${toothGroup(scale, width / 2, cy)}
    <text x="${width / 2}" y="${textY}" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="${fontSize}" fill="#ffffff" opacity="0.96">DentalCare AI</text>
  </svg>`;
}

const densities = [
  ['mdpi', 48, 108],
  ['hdpi', 72, 162],
  ['xhdpi', 96, 216],
  ['xxhdpi', 144, 324],
  ['xxxhdpi', 192, 432],
];

for (const [density, legacy, fg] of densities) {
  const dir = path.join(resDir, `mipmap-${density}`);
  await fs.mkdir(dir, { recursive: true });
  await sharp(Buffer.from(fullIconSvg(legacy, 'square'))).png().toFile(path.join(dir, 'ic_launcher.png'));
  await sharp(Buffer.from(fullIconSvg(legacy, 'round'))).png().toFile(path.join(dir, 'ic_launcher_round.png'));
  await sharp(Buffer.from(foregroundSvg(fg))).png().toFile(path.join(dir, 'ic_launcher_foreground.png'));
}

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...(await walk(full)));
    else files.push(full);
  }
  return files;
}

const splashFiles = (await walk(resDir)).filter((f) => path.basename(f) === 'splash.png');
for (const file of splashFiles) {
  const meta = await sharp(file).metadata();
  const width = meta.width || 480;
  const height = meta.height || 320;
  await sharp(Buffer.from(splashSvg(width, height))).png().toFile(file);
  console.log(`splash ${path.relative(resDir, file)} ${width}x${height}`);
}

console.log('✓ icons and splash screens generated');
