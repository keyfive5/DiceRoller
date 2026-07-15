// Synthesizes assets/sounds/roll.wav (dice tumbling — a burst of small
// clicks) and land.wav (sharp double clack as the dice settle).
// Pure Node, no dependencies. Run: node scripts/make-sounds.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const SR = 44100;

function writeWav(name, buf) {
  let peak = 0;
  for (const v of buf) peak = Math.max(peak, Math.abs(v));
  const norm = 0.79 / (peak || 1);
  const fadeStart = Math.floor(buf.length - 0.01 * SR);
  const dataLen = buf.length * 2;
  const wav = Buffer.alloc(44 + dataLen);
  wav.write('RIFF', 0);
  wav.writeUInt32LE(36 + dataLen, 4);
  wav.write('WAVE', 8);
  wav.write('fmt ', 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(SR, 24);
  wav.writeUInt32LE(SR * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write('data', 36);
  wav.writeUInt32LE(dataLen, 40);
  for (let i = 0; i < buf.length; i++) {
    let v = buf[i] * norm;
    if (i > fadeStart) v *= (buf.length - i) / (buf.length - fadeStart);
    wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2);
  }
  mkdirSync(join(root, 'assets', 'sounds'), { recursive: true });
  writeFileSync(join(root, 'assets', 'sounds', name), wav);
  console.log('Wrote assets/sounds/' + name, wav.length, 'bytes');
}

// one hard little click: noise transient + a woody resonance
function clickInto(buf, at, gain, freq) {
  const start = Math.floor(at * SR);
  const dur = Math.floor(0.05 * SR);
  for (let i = 0; i < dur && start + i < buf.length; i++) {
    const t = i / SR;
    let s = 0;
    if (t < 0.006) s += (Math.random() * 2 - 1) * 0.9 * (1 - t / 0.006);
    s += Math.sin(2 * Math.PI * freq * t) * 0.6 * Math.exp(-t / 0.012);
    s += Math.sin(2 * Math.PI * freq * 2.7 * t) * 0.25 * Math.exp(-t / 0.007);
    buf[start + i] += s * gain;
  }
}

// --- roll.wav: dice tumbling, ~0.8s of scattered clicks ---
{
  const dur = 0.82;
  const buf = new Float64Array(Math.floor(dur * SR));
  // clicks thin out and soften as the dice lose energy
  const hits = [
    [0.0, 1.0, 2400],
    [0.05, 0.8, 1900],
    [0.13, 0.9, 2800],
    [0.2, 0.7, 2100],
    [0.29, 0.75, 2500],
    [0.38, 0.6, 1750],
    [0.48, 0.55, 2300],
    [0.6, 0.45, 2000],
    [0.72, 0.35, 2600],
  ];
  for (const [at, g, f] of hits) clickInto(buf, at, g, f);
  writeWav('roll.wav', buf);
}

// --- land.wav: sharp clack + tiny second bounce ---
{
  const dur = 0.22;
  const buf = new Float64Array(Math.floor(dur * SR));
  clickInto(buf, 0, 1.0, 1500);
  // low body of the landing
  for (let i = 0; i < buf.length; i++) {
    const t = i / SR;
    buf[i] += Math.sin(2 * Math.PI * 210 * Math.exp(-t * 6) * t) * 0.5 * Math.exp(-t / 0.05);
  }
  clickInto(buf, 0.09, 0.35, 2100);
  writeWav('land.wav', buf);
}
