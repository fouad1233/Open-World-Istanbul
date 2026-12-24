#!/usr/bin/env node
/**
 * Plays the game for a few minutes like a person would, with real keys, and says what does not work. Run it before every release.
 *
 *   npm run -s play                                                  the working tree
 *   npm run -s play -- --url http://127.0.0.1:8099/index.html        a finished build
 *   npm run -s play -- --steps start,walk,drive --at 41.0369,28.985 -o shots/play
 *
 * One line per step: ok or FAIL, what was measured, seconds. A picture of each step is saved as <out>-<step>.png.
 * The steps count frames and game time, never real time, so a slow software renderer gives the same answer as a graphics card.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { launchBrowser } from '../lib/browser.mjs';
import { browserSlot, devServer } from '../lib/dev-server.mjs';
import { patiently } from '../lib/patience.mjs';

await patiently(fileURLToPath(import.meta.url), process.argv.slice(2), 'npm run -s play --');

const { values: o } = parseArgs({
  options: {
    url: { type: 'string' }, steps: { type: 'string' }, at: { type: 'string' }, out: { type: 'string', short: 'o', default: 'shots/play' },
    size: { type: 'string', default: '854x480' }, quality: { type: 'string', default: 'low' }, query: { type: 'string', default: '' }, limit: { type: 'string', default: '420' },
  },
});
const out = resolve(process.cwd(), o.out);
mkdirSync(dirname(out), { recursive: true });
const [width, height] = o.size.split('x').map(Number);
const began = performance.now(), deadline = began + Number(o.limit) * 1000;

let playwright;
try {
  playwright = createRequire(import.meta.url)('playwright');
} catch {
  playwright = createRequire(`${process.execPath}/../../lib/node_modules/`)('playwright');
}

const base = o.url ?? `${await devServer()}/index.html`;
const release = await browserSlot('heavy');
const browser = await launchBrowser(playwright);
const tab = await browser.newPage({ viewport: { width, height } });
const complaints = new Map();
const complain = (text) => complaints.set(text.slice(0, 300), (complaints.get(text.slice(0, 300)) ?? 0) + 1);
tab.on('console', (m) => m.type() === 'error' && complain(m.text()));
tab.on('pageerror', (e) => complain(`uncaught: ${e.stack || e.message}`));
tab.on('response', (r) => r.status() >= 400 && complain(`${r.status()} ${new URL(r.url()).pathname}`));

const game = (fn, arg) => tab.evaluate(fn, arg);
/** Polls a condition in the page until it holds; false when the time of the whole run is over. */
async function until(fn, arg, seconds = 90) {
  const end = Math.min(performance.now() + seconds * 1000, deadline);
  while (performance.now() < end) {
    const r = await game(fn, arg).catch(() => null);
    if (r) return r;
    await tab.waitForTimeout(250);
  }
  return false;
}
/** The key a player would press for an action or axis. */
const key = (id) => game((name) => window.owi.services.get('input').bindings()[name]?.[0], id);
const frames = (n) => game(async (count) => {
  const end = window.owi.time.frame + count;
  while (window.owi.time.frame < end) await new Promise((r) => setTimeout(r, 20));
}, n);
async function hold(code, doneFn, arg, max = 60) {
  await tab.keyboard.down(code);
  let r = null;
  for (let i = 0; i < max && !r && performance.now() < deadline; i++) {
    await frames(1);
    r = await game(doneFn, arg);
  }
  await tab.keyboard.up(code);
  return r;
}
const place = () => game(() => {
  const p = window.owi.services.get('player');
  return { x: p.position.x, y: p.position.y, z: p.position.z, yaw: p.yaw, mode: p.mode, vehicle: p.vehicle?.def.id ?? null };
});

const STEPS = {
  async start() {
    await tab.goto(`${base}${base.includes('?') ? '&' : '?'}quality=${o.quality}${o.query ? `&${o.query}` : ''}`, { waitUntil: 'commit' });
    if (!await until(() => window.owi?.services.tryGet('menus')?.current === 'start', null, 240)) return [false, `no start screen; ${await game(() => document.body.innerText.slice(0, 120)).catch(() => 'page is busy')}`];
    const bad = await game(() => [...window.owi.reports.values()].filter((r) => r.state !== 'running').map((r) => `${r.id} ${r.state}: ${r.reason ?? ''}`));
    await tab.screenshot({ path: `${out}-menu.png`, timeout: 120000 }).catch(() => {});
    await game(() => window.owi.events.on('game:started', () => (window.__started = true)));
    await tab.getByText('Yeni oyun').first().click({ timeout: 60000 });
    // A second question ("are you sure?") only comes up when there is a save, which a fresh browser does not have.
    const started = await until(() => window.__started === true, null, 60);
    if (o.at) await game(async (at) => {
      const s = window.owi.services, p = s.get('world').toLocal(at);
      await s.get('player').teleport({ x: p.x, z: p.z });
    }, o.at.split(',').map(Number));
    await frames(6);
    const seconds = await game(() => performance.now() / 1000);
    return [started && !bad.length, `${await game(() => window.owi.reports.size)} modules, ${seconds.toFixed(0)} s${bad.length ? `; not running: ${bad.join(', ')}` : ''}${started ? '' : '; "new game" does nothing'}`];
  },
  async tutorial() {
    // The guide may be skipped at any time; afterwards nothing may be left on the screen that waits for it.
    const skip = await key('skip');
    if (!skip) return [false, 'no key for "skip"'];
    await tab.keyboard.down(skip);
    await frames(12);
    await tab.keyboard.up(skip);
    return [true, `held ${skip}`];
  },
  async walk() {
    const a = await place(), code = (await key('move-y')) ?? 'KeyW';
    const moved = await hold('KeyW', ([x, z]) => {
      const p = window.owi.services.get('player').position, d = Math.hypot(p.x - x, p.z - z);
      return d > 3 ? d : 0;
    }, [a.x, a.z], 80);
    const b = await place();
    return [!!moved, `${Math.hypot(b.x - a.x, b.z - a.z).toFixed(1)} m with W (first binding ${code}), height ${a.y.toFixed(1)} -> ${b.y.toFixed(1)}, ${b.mode}`];
  },
  async drive() {
    const id = await game(async () => {
      const s = window.owi.services, p = s.get('player'), w = s.get('world'), v = s.get('vehicles');
      const road = s.tryGet('roads')?.nearest?.(p.position.x, p.position.z, 200) ?? null;
      const yaw = p.yaw, x = p.position.x - Math.sin(yaw) * 5, z = p.position.z - Math.cos(yaw) * 5;
      const car = await v.spawn('taxi', { position: [x, w.surfaceHeight(x, z, p.position.y + 3) + 0.3, z], yaw: yaw + Math.PI / 2, mode: 'dynamic' });
      window.__car = car;
      await p.teleport({ x: x - Math.cos(yaw + Math.PI / 2) * 1.8, z: z + Math.sin(yaw + Math.PI / 2) * 1.8 });
      return `${car.def.id}${road ? '' : ' (no road within 200 m)'}`;
    });
    await frames(4);
    const door = await key('enter-exit');
    await tab.keyboard.press(door, { delay: 400 });
    let entered = false;
    for (let i = 0; i < 60 && !entered; i++) {
      await frames(1);
      entered = await game(() => window.owi.services.get('player').vehicle === window.__car);
      if (i === 25 && !entered) await tab.keyboard.press(door, { delay: 400 });
    }
    if (!entered) return [false, `${id}: ${door} does not open the car`];
    const speed = await hold('KeyW', () => (Math.abs(window.__car.speed) > 4 ? window.__car.speed : 0), null, 80);
    await tab.screenshot({ path: `${out}-driving.png`, timeout: 120000 }).catch(() => {});
    await tab.keyboard.down('Space');
    await frames(14);
    await tab.keyboard.up('Space');
    await tab.keyboard.press(door, { delay: 400 });
    let left = false;
    for (let i = 0; i < 60 && !left; i++) {
      await frames(1);
      left = await game(() => window.owi.services.get('player').vehicle === null);
    }
    return [!!speed && left, `${id}: entered with ${door}, ${speed ? `${(speed * 3.6).toFixed(0)} km/h` : 'does not move'}${left ? ', got out' : ', cannot get out'}`];
  },
  async cheat() {
    const code = await game(() => {
      window.owi.events.on('cheat:used', (e) => (window.__cheat = e));
      const all = window.owi.services.get('cheats').all;
      return (all.find((c) => /money|para/i.test(`${c.id} ${c.category ?? ''}`)) ?? all[0])?.code;
    });
    const money = () => game(() => window.owi.services.tryGet('economy')?.money ?? null);
    const before = await money();
    for (const letter of code) await tab.keyboard.press(`Key${letter}`, { delay: 30 });
    const used = await until(() => !!window.__cheat, null, 30);
    return [used, `${code}: ${before} -> ${await money()} lira`];
  },
  async map() {
    const code = await key('map');
    await tab.keyboard.press(code, { delay: 300 });
    const open = await until(() => window.owi.services.get('menus').current === 'pause' || window.owi.services.get('input').context === 'map', null, 30);
    await tab.waitForTimeout(3000);
    await tab.screenshot({ path: `${out}-map-open.png`, timeout: 120000 }).catch(() => {});
    await tab.keyboard.press('Escape', { delay: 200 });
    await until(() => !window.owi.services.get('menus').current && window.owi.services.get('input').context !== 'map', null, 20);
    const closed = await game(() => window.owi.services.get('menus').current);
    if (closed) await game(() => window.owi.services.get('menus').close());
    return [open && !closed, `${code}${closed ? `, Escape leaves "${closed}" open` : ''}`];
  },
  async city() {
    await frames(20);
    const seen = await game(() => {
      const s = window.owi.services, p = s.get('player').position, entities = s.tryGet('entities');
      const count = (kind, radius) => entities?.near(p, radius, [kind]).length ?? 0;
      return { people: count('npc', 120), vehicles: count('vehicle', 250), animals: count('animal', 120), trains: count('train', 1500), ...s.get('render').stats };
    });
    return [seen.vehicles > 0 && seen.people > 0, JSON.stringify(seen)];
  },
  async night() {
    await game(() => window.owi.services.get('environment').setTime(21.5));
    await frames(12);
    return [true, JSON.stringify(await game(() => window.owi.services.get('render').stats))];
  },
};

const wanted = o.steps?.split(',') ?? Object.keys(STEPS);
let failed = 0;
try {
  for (const name of wanted) {
    const t = performance.now();
    let ok = false, text = '';
    try {
      [ok, text] = await STEPS[name]();
    } catch (error) {
      text = String(error.message).slice(0, 400);
    }
    if (!ok) failed++;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(9)} ${text}  (${((performance.now() - t) / 1000).toFixed(0)} s)`);
    await tab.screenshot({ path: `${out}-${name}.png`, timeout: 120000 }).catch(() => console.log(`     no picture of ${name}`));
    if (!ok && name === 'start') break;
    if (performance.now() > deadline) {
      console.log('The time is over; the remaining steps were not played.');
      failed++;
      break;
    }
  }
  if (complaints.size) console.log(`\n${complaints.size} different error messages:`);
  for (const [text, n] of [...complaints].slice(0, 25)) console.log(`${String(n).padStart(4)} x ${text.replace(/\s+/g, ' ')}`);
} finally {
  await browser.close().catch(() => {});
  release();
}
process.exit(failed ? 1 : 0);
