/**
 * Renders the test drive and single states to WAV files.
 *   node tools/sounds/drive.mjs <folder> '<json: { name: Drive }>'      see `Drive` in scene.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launchBrowser, loadPlaywright } from '../lib/browser.mjs';
import { browserSlot, devServer } from '../lib/dev-server.mjs';

const playwright = loadPlaywright();
const [folder, json] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const base = await devServer(), release = await browserSlot('light'), browser = await launchBrowser(playwright);
try {
  const page = await browser.newPage();
  page.on('pageerror', (e) => console.error(String(e)));
  page.on('console', (m) => ['warning', 'error'].includes(m.type()) && console.error(m.text()));
  await page.goto(new URL('dev/audio.html', base).href);
  for (const [name, drive] of Object.entries(JSON.parse(json))) {
    const wav = await page.evaluate(async ([url, d]) => (await import(url)).render(d), [new URL('tools/sounds/scene.ts', base).href, drive]);
    writeFileSync(join(folder, `${name}.wav`), Buffer.from(wav, 'base64'));
  }
} finally {
  await browser.close();
  release();
}
