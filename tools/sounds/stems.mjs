/**
 * Takes scenes of the stand apart: node tools/sounds/stems.mjs <folder> '<json: { name: query }>'
 * Every query is one of `stand.ts` with `offline=<seconds>`. Writes <name>.stems.wav with eight channels: music, own engine, own tyres and wind, everything else;
 * with `foot=1` the beds of the city, its single sounds, vehicles, the player. <name>.diary.json: the beds of every second.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { launchBrowser } from '../lib/browser.mjs';
import { browserSlot, devServer } from '../lib/dev-server.mjs';

let playwright;
try {
  playwright = createRequire(import.meta.url)('playwright');
} catch {
  playwright = createRequire(`${process.execPath}/../../lib/node_modules/`)('playwright');
}
const [folder, json] = process.argv.slice(2), RATE = 48000, CHANNELS = 8;
mkdirSync(folder, { recursive: true });
const base = await devServer(), release = await browserSlot('light'), browser = await launchBrowser(playwright);
try {
  for (const [name, query] of Object.entries(JSON.parse(json))) {
    const page = await browser.newPage(), t = Date.now();
    page.on('pageerror', (e) => console.error(name, String(e)));
    page.on('console', (m) => ['warning', 'error'].includes(m.type()) && console.error(name, m.text()));
    await page.goto(new URL(`tools/sounds/stand.html?${query}`, base).href);
    await page.waitForFunction(() => window.stand, null, { timeout: 60000 });
    const made = await page.evaluate(() => window.stand.apart()), pcm = Buffer.from(made.pcm, 'base64'), head = Buffer.alloc(44);
    writeFileSync(join(folder, `${name}.diary.json`), JSON.stringify(made.diary));
    await page.close();
    head.write('RIFF', 0);
    head.writeUInt32LE(36 + pcm.length, 4);
    head.write('WAVEfmt ', 8);
    head.writeUInt32LE(16, 16);
    head.writeUInt16LE(1, 20);
    head.writeUInt16LE(CHANNELS, 22);
    head.writeUInt32LE(RATE, 24);
    head.writeUInt32LE(RATE * CHANNELS * 2, 28);
    head.writeUInt16LE(CHANNELS * 2, 32);
    head.writeUInt16LE(16, 34);
    head.write('data', 36);
    head.writeUInt32LE(pcm.length, 40);
    writeFileSync(join(folder, `${name}.stems.wav`), Buffer.concat([head, pcm]));
    console.log(`${name}: ${(pcm.length / CHANNELS / 2 / RATE).toFixed(1)} s rendered in ${((Date.now() - t) / 1000).toFixed(0)} s`);
  }
} finally {
  await browser.close();
  release();
}
