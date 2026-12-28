/**
 * Plays the scenes of `stand.ts` in a browser and stores what was heard.
 *   node tools/sounds/stand.mjs <folder> <name> ['block=1&backlog=300&only=drive']
 * Writes <name>.wav and <name>.json (requests, seconds, processor time of the audio threads). `stand.py` reads them.
 */
import { closeSync, mkdirSync, openSync, readdirSync, readFileSync, writeFileSync, writeSync } from 'node:fs';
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
const [folder, name, query = ''] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });

/** Processor seconds of all threads that make sound, by name. The recorder moves the whole graph to the worklet thread. */
function audioTime() {
  const out = {};
  for (const pid of readdirSync('/proc').filter((p) => /^\d+$/.test(p))) {
    try {
      if (!readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes('--type=renderer')) continue;
      for (const tid of readdirSync(`/proc/${pid}/task`)) {
        const stat = readFileSync(`/proc/${pid}/task/${tid}/stat`, 'utf8'), comm = stat.slice(stat.indexOf('(') + 1, stat.lastIndexOf(')'));
        if (!/audio|reverb|convol/i.test(comm)) continue;
        const f = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
        out[`${pid}:${comm}`] = (out[`${pid}:${comm}`] ?? 0) + (Number(f[11]) + Number(f[12])) / 100;
      }
    } catch { /* gone */ }
  }
  return out;
}

const base = await devServer(), release = await browserSlot('light'), browser = await launchBrowser(playwright);
try {
  const page = await browser.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => ['warning', 'error'].includes(m.type()) && errors.push(m.text()));
  await page.goto(new URL(`tools/sounds/stand.html?${query}`, base).href);
  await page.waitForFunction(() => window.stand, null, { timeout: 60000 });
  const before = audioTime(), usage = [];
  let old = before, stamp = Date.now();
  await page.evaluate(() => void window.stand.run().then(() => (window.stand.done = true), (e) => { console.error(e); window.stand.done = true; }));
  const file = openSync(join(folder, `${name}.wav`), 'w'), head = Buffer.alloc(44);
  writeSync(file, head);
  let bytes = 0;
  for (let done = false; !done; ) {
    await new Promise((r) => setTimeout(r, 1000));
    done = await page.evaluate(() => window.stand.done);
    const part = await page.evaluate(() => window.stand.drain());
    if (part) bytes += writeSync(file, Buffer.from(part.pcm, 'base64'));
    const now = audioTime(), wall = (Date.now() - stamp) / 1000;
    const share = {};
    for (const k in now) share[k.split(':')[1]] = (share[k.split(':')[1]] ?? 0) + (now[k] - (old[k] ?? 0)) / wall;
    usage.push(share);
    old = now;
    stamp = Date.now();
  }
  const report = await page.evaluate(() => window.stand.report());
  head.write('RIFF', 0);
  head.writeUInt32LE(36 + bytes, 4);
  head.write('WAVEfmt ', 8);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20);
  head.writeUInt16LE(2, 22);
  head.writeUInt32LE(report.rate, 24);
  head.writeUInt32LE(report.rate * 4, 28);
  head.writeUInt16LE(4, 32);
  head.writeUInt16LE(16, 34);
  head.write('data', 36);
  head.writeUInt32LE(bytes, 40);
  writeSync(file, head, 0, 44, 0);
  closeSync(file);
  writeFileSync(join(folder, `${name}.json`), JSON.stringify({ ...report, usage, errors }));
  if (errors.length) console.error([...new Set(errors)].slice(0, 8).join('\n'));
} finally {
  await browser.close();
  release();
}
