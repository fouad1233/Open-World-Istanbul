#!/usr/bin/env node
/**
 * Lives a day in the game with real keys and says what does not work: bench, simit, gulls, tea, home, rubbish, rooms, radio, save.
 *
 *   npm run -s life                                          everything
 *   npm run -s life -- --steps start,home -o /tmp/life       groups: street, home, rooms; or single steps
 *   npm run -s life -- --steps start --stay 180 -o /tmp/x    stays open; `echo oven,bed > /tmp/x.next` plays more, read fresh from the disk
 *
 * One line per step: ok or FAIL, what the player read and what changed. Pictures: <out>-<state>.png.
 */
import { createRequire } from 'node:module';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { launchBrowser } from '../lib/browser.mjs';
import { browserSlot, devServer } from '../lib/dev-server.mjs';
import { patiently } from '../lib/patience.mjs';
import { Life } from './life/player.mjs';

await patiently(fileURLToPath(import.meta.url), process.argv.slice(2), 'npm run -s life --');

const { values: o } = parseArgs({
  options: {
    url: { type: 'string' }, steps: { type: 'string' }, out: { type: 'string', short: 'o', default: 'shots/life' }, size: { type: 'string', default: '1024x576' },
    quality: { type: 'string', default: 'low' }, query: { type: 'string', default: '' }, limit: { type: 'string', default: '3000' }, stay: { type: 'string', default: '0' },
  },
});
const out = resolve(process.cwd(), o.out), [width, height] = o.size.split('x').map(Number);

let playwright;
try {
  playwright = createRequire(import.meta.url)('playwright');
} catch {
  playwright = createRequire(`${process.execPath}/../../lib/node_modules/`)('playwright');
}

const base = o.url ?? `${await devServer()}/index.html`, release = await browserSlot('heavy'), browser = await launchBrowser(playwright);
const tab = await browser.newPage({ viewport: { width, height } }), deadline = performance.now() + Number(o.limit) * 1000, g = new Life(tab, out, deadline);
await g.prepare();
const complaints = new Map();
const complain = (text) => complaints.set(text.slice(0, 300), (complaints.get(text.slice(0, 300)) ?? 0) + 1);
tab.on('console', (m) => m.type() === 'error' && complain(m.text()));
tab.on('pageerror', (e) => complain(`uncaught: ${e.stack || e.message}`));

async function start() {
  await tab.goto(`${base}${base.includes('?') ? '&' : '?'}quality=${o.quality}${o.query ? `&${o.query}` : ''}`, { waitUntil: 'commit' });
  if (!await g.until(() => window.owi?.services.tryGet('menus')?.current === 'start', null, 300)) return [false, 'no start screen'];
  const bad = await g.eval(() => [...window.owi.reports.values()].filter((r) => r.state !== 'running' && !(location.search.includes('disable=') && r.state === 'skipped')).map((r) => `${r.id} ${r.state}: ${r.reason ?? ''}`));
  await g.eval(() => window.owi.events.on('game:started', () => (window.__started = true)));
  await tab.getByText('Yeni oyun').first().click({ timeout: 60000 });
  if (!await g.until(() => window.__started === true, null, 90)) return [false, '"Yeni oyun" does nothing'];
  await g.eval(() => (window.__qa.freeze(), window.__life.listen()));
  // The guide for new players is another test; nothing of it may be left on the screen.
  await g.live(6, () => window.__life.dialog());
  if (await g.dialog()) await g.answer('geç');
  await g.live(1);
  await g.said();
  return [!bad.length, `${await g.eval(() => (performance.now() / 1000).toFixed(0))} s${bad.length ? `; not running: ${bad.join(', ')}` : ''}`];
}

async function load() {
  Object.setPrototypeOf(g, (await import(`./life/player.mjs?${Date.now()}`)).Life.prototype);
  const groups = {};
  for (const name of ['street', 'home', 'rooms']) groups[name] = (await import(`./life/${name}.mjs?${Date.now()}`))[name];
  return { groups, steps: { start, ...groups.street, ...groups.home, ...groups.rooms } };
}

let failed = 0;
async function perform(names) {
  const { groups, steps } = await load(), wanted = names.length ? names.flatMap((n) => (groups[n] ? Object.keys(groups[n]) : n)) : Object.keys(steps);
  for (const name of wanted) {
    const t = performance.now();
    let ok = false, text = `unknown; there are ${Object.keys(steps).join(', ')}`;
    try {
      if (steps[name]) [ok, text] = await steps[name](g);
    } catch (error) {
      text = `${String(error.message).slice(0, 500)}; ${(await g.said().catch(() => [])).join(' | ')}`;
      await g.picture(`${name}-stuck`, { frames: 3 }).catch(() => {});
      // Nothing that this step left open may stop the next one.
      for (let i = 0; i < 3 && await g.eval(() => !!window.owi.services.get('ui').menuOpen).catch(() => false); i++) {
        await tab.keyboard.press('Escape').catch(() => {});
        await g.live(0.4).catch(() => {});
      }
      await g.live(0.5).catch(() => {});
    }
    if (!ok) failed++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(9)} ${text}  (${((performance.now() - t) / 1000).toFixed(0)} s)`);
    if (!ok && (name === 'start' || tab.isClosed() || /crashed/.test(text))) return false;
    if (performance.now() > deadline) {
      console.log('The time is over; the remaining steps were not played.');
      failed++;
      return false;
    }
  }
  return true;
}

try {
  let going = await perform(o.steps?.split(',') ?? []);
  const next = `${out}.next`;
  for (let idle = performance.now(); going && performance.now() - idle < Number(o.stay) * 1000; await new Promise((r) => setTimeout(r, 500))) {
    if (!existsSync(next)) continue;
    const names = readFileSync(next, 'utf8').trim().split(/[\s,]+/);
    rmSync(next);
    console.log(`--- ${names.join(', ')}; so far ${[...complaints.keys()].map((c) => c.slice(0, 160)).join(' || ') || 'no error messages'}`);
    going = await perform(names);
    idle = performance.now();
  }
  if (complaints.size) console.log(`\n${complaints.size} different error messages:`);
  for (const [text, n] of [...complaints].slice(0, 25)) console.log(`${String(n).padStart(4)} x ${text.replace(/\s+/g, ' ')}`);
} finally {
  await browser.close().catch(() => {});
  release();
}
process.exit(failed ? 1 : 0);
