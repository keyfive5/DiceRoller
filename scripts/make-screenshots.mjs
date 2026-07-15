// Captures App Store 6.5" screenshots (1242x2688 = 414x896 @3x) from the
// running expo web server on :8093 using headless Chrome.
// Run: node scripts/make-screenshots.mjs
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'screenshots', '6.5');
mkdirSync(OUT, { recursive: true });

const URL = 'http://localhost:8093';
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: 'new',
  args: ['--force-color-profile=srgb', '--hide-scrollbars'],
});
const page = await browser.newPage();
await page.setViewport({ width: 414, height: 896, deviceScaleFactor: 3 });
await page.emulateMediaFeatures([{ name: 'prefers-color-scheme', value: 'dark' }]);

async function load(count, stats) {
  await page.goto(URL, { waitUntil: 'networkidle2' });
  await page.evaluate(
    (c, s) => {
      localStorage.clear();
      if (c) localStorage.setItem('diceroller.count', String(c));
      if (s) localStorage.setItem('diceroller.stats', JSON.stringify(s));
    },
    count ?? null,
    stats ?? null,
  );
  await page.reload({ waitUntil: 'networkidle2' });
  await page.waitForFunction(() => document.body.innerText.includes('TAP TO ROLL'), {
    timeout: 30000,
  });
  await new Promise((r) => setTimeout(r, 1200)); // fonts/layout settle
}

async function roll() {
  await page.evaluate(() => {
    document.elementFromPoint(207, 430).dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  // roll animation ~950ms + label fade; wait for everything to settle
  await new Promise((r) => setTimeout(r, 3000));
}

// 01 — first-launch idle: two dice + TAP TO ROLL
await load(null, null);
await page.screenshot({ path: join(OUT, '01-idle.png') });
console.log('01-idle.png');

// 02 — five dice, rolled, total showing
await load(5, { rolls: 34, sum: 412, dice: 118 });
await roll();
await page.screenshot({ path: join(OUT, '02-five.png') });
console.log('02-five.png');

// 03 — single big die, rolled
await load(1, { rolls: 7, sum: 26, dice: 7 });
await roll();
await page.screenshot({ path: join(OUT, '03-single.png') });
console.log('03-single.png');

// 04 — six dice, long-running stats
await load(6, { rolls: 128, sum: 1580, dice: 452 });
await roll();
await page.screenshot({ path: join(OUT, '04-stats.png') });
console.log('04-stats.png');

await browser.close();
console.log('done ->', OUT);
