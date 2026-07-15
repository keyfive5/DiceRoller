// Generates assets/icon.png (1024), assets/splash-icon.png (1024, transparent),
// assets/favicon.png (48) from inline SVG. Run: node scripts/make-icons.mjs
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
mkdirSync(join(root, 'assets'), { recursive: true });

const defs = `
  <defs>
    <radialGradient id="bg" cx="50%" cy="40%" r="80%">
      <stop offset="0%" stop-color="#1e1d18"/>
      <stop offset="100%" stop-color="#0d0e12"/>
    </radialGradient>
    <radialGradient id="ivory" cx="34%" cy="26%" r="95%">
      <stop offset="0%" stop-color="#FFFDF2"/>
      <stop offset="55%" stop-color="#F3ECD8"/>
      <stop offset="85%" stop-color="#DDD2B4"/>
      <stop offset="100%" stop-color="#C4B692"/>
    </radialGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#FFFFFF"/>
      <stop offset="100%" stop-color="#9E9070"/>
    </linearGradient>
    <radialGradient id="pip" cx="38%" cy="32%" r="80%">
      <stop offset="0%" stop-color="#3A3C46"/>
      <stop offset="100%" stop-color="#16171D"/>
    </radialGradient>
    <radialGradient id="ground" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#000" stop-opacity="0.55"/>
      <stop offset="100%" stop-color="#000" stop-opacity="0"/>
    </radialGradient>
  </defs>`;

// a die at 0,0 with size s (face value 5), reused for icon + splash
function die(s) {
  const pipR = s * 0.088;
  const pips = [
    [0.27, 0.27],
    [0.73, 0.27],
    [0.5, 0.5],
    [0.27, 0.73],
    [0.73, 0.73],
  ];
  let out = `
    <clipPath id="faceClip">
      <rect x="${s * 0.026}" y="${s * 0.026}" width="${s * 0.948}" height="${s * 0.948}" rx="${s * 0.19}"/>
    </clipPath>
    <rect x="0" y="0" width="${s}" height="${s}" rx="${s * 0.21}" fill="url(#edge)"/>
    <rect x="${s * 0.026}" y="${s * 0.026}" width="${s * 0.948}" height="${s * 0.948}" rx="${s * 0.19}" fill="url(#ivory)"/>
    <circle cx="${s * 0.3}" cy="${s * 0.22}" r="${s * 0.38}" fill="rgba(255,255,255,0.25)" clip-path="url(#faceClip)"/>`;
  for (const [x, y] of pips) {
    out += `<circle cx="${x * s}" cy="${y * s}" r="${pipR}" fill="url(#pip)"/>
      <circle cx="${x * s - pipR * 0.28}" cy="${y * s - pipR * 0.3}" r="${pipR * 0.32}" fill="rgba(255,255,255,0.22)"/>`;
  }
  return out;
}

const S = 660;
const scene = `
  <ellipse cx="512" cy="850" rx="360" ry="70" fill="url(#ground)"/>
  <g transform="translate(512 512) rotate(11) translate(${-S / 2} ${-S / 2})">
    ${die(S)}
  </g>`;

const iconSvg = `<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
  ${defs}
  <rect width="1024" height="1024" fill="url(#bg)"/>
  ${scene}
</svg>`;

const splashSvg = `<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
  ${defs}
  ${scene}
</svg>`;

await sharp(Buffer.from(iconSvg)).resize(1024, 1024).png().toFile(join(root, 'assets', 'icon.png'));
await sharp(Buffer.from(splashSvg)).resize(1024, 1024).png().toFile(join(root, 'assets', 'splash-icon.png'));
await sharp(Buffer.from(iconSvg)).resize(48, 48).png().toFile(join(root, 'assets', 'favicon.png'));
console.log('Wrote icon.png, splash-icon.png, favicon.png');
