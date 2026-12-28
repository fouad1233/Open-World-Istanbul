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
import { slowLine } from './stand-line.mjs';

let playwright;
try {
  playwright = createRequire(import.meta.url)('playwright');
} catch {
  playwright = createRequire(`${process.execPath}/../../lib/node_modules/`)('playwright');
}
const [folder, name, query = ''] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });

/** Seconds in which the whole machine waited for memory. On a shared machine such a pause stops every program, the sound included: it says nothing about the game. */
const starved = () => {
  try {
    return Number(/full.*total=(\d+)/.exec(readFileSync('/proc/pressure/memory', 'utf8'))[1]) / 1e6;
  } catch {
    return 0;
  }
};
/** The processes of the own browser that show pages; other people's browsers run on the same machine. */
let own = [];
/** Processor seconds of all threads that make sound, by name. The recorder moves the whole graph to the worklet thread. */
function audioTime() {
  const out = {};
  for (const pid of own) {
    try {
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

const megabits = Number(new URLSearchParams(query).get('line')), server = await devServer(), line = megabits ? await slowLine(server, megabits) : null, base = line?.url ?? server;
const release = await browserSlot('light'), browser = await launchBrowser(playwright);
try {
  const page = await browser.newPage({ ignoreHTTPSErrors: true }), errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => ['warning', 'error'].includes(m.type()) && errors.push(m.text()));
  await page.goto(new URL(`tools/sounds/stand.html?${query}`, base).href);
  await page.waitForFunction(() => window.stand, null, { timeout: 60000 });
  own = (await (await browser.newBrowserCDPSession()).send('SystemInfo.getProcessInfo')).processInfo.filter((p) => p.type === 'renderer').map((p) => p.id);
  // Is the main thread at work (R) or does it wait for somebody (S), and who works meanwhile?
  const threads = [], profiler = new URLSearchParams(query).has('profile') ? await page.context().newCDPSession(page) : null;
  const sampler = profiler && setInterval(() => {
    const row = { at: Date.now(), of: {} };
    for (const pid of own) for (const tid of readdirSync(`/proc/${pid}/task`)) {
      try {
        const stat = readFileSync(`/proc/${pid}/task/${tid}/stat`, 'utf8'), name = tid === String(pid) ? 'MAIN' : stat.slice(stat.indexOf('(') + 1, stat.lastIndexOf(')')), f = stat.slice(stat.lastIndexOf(')') + 2).split(' ');
        row.of[`${name}#${tid}`] = [f[0], Number(f[11]) + Number(f[12])];
      } catch { /* gone */ }
    }
    threads.push(row);
  }, 250);
  if (profiler) {
    await profiler.send('Profiler.enable');
    await profiler.send('Profiler.setSamplingInterval', { interval: 5000 });
    await profiler.send('Profiler.start');
  }
  line?.limit();
  const before = audioTime(), usage = [], hungry = starved();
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
  if (profiler) {
    clearInterval(sampler);
    writeFileSync(join(folder, `${name}.profile.json`), JSON.stringify({ profile: (await profiler.send('Profiler.stop')).profile, threads }));
  }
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
  writeFileSync(join(folder, `${name}.json`), JSON.stringify({ ...report, usage, errors, starved: starved() - hungry, line: line?.log ?? [] }));
  if (errors.length) console.error([...new Set(errors)].slice(0, 8).join('\n'));
} finally {
  await browser.close();
  line?.close();
  release();
}
