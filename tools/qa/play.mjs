#!/usr/bin/env node
/**
 * Plays the game for a few minutes like a person would, with real keys, and says what does not work. Run it before every release.
 *
 *   npm run -s play                                                  the working tree
 *   npm run -s play -- --url http://127.0.0.1:8099/index.html        a finished build
 *   npm run -s play -- --steps start,walk,drive --at 41.0369,28.985 -o shots/play
 *
 *   npm run -s play -- --steps start,body                            groups: body, cars, craft, race, taxi
 *   npm run -s play -- --phone --steps start,walk                     a strong phone: its screen, touches, limits of its graphics card
 *   npm run -s play -- --steps start --stay 180 -o /tmp/x            stays open 180 s after the last step; `echo jump,swim > /tmp/x.next` plays more
 *
 *   npm run -s play -- --program native/.game --steps start,body     the program without a browser, see native/tab.mjs
 *
 *   npm run -s play -- --more /tmp/mine.mjs --steps start,film-mine   steps of your own: `export const more = { async 'film-mine'(g) { ... } }`
 *
 * One line per step: ok or FAIL, what was measured, seconds. Pictures are saved as <out>-<state>.png.
 * After the start the clock is stepped by hand and only pictures are drawn (play/session.mjs): the answer is the same on every machine.
 */
import { existsSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { launchBrowser, loadPlaywright } from '../lib/browser.mjs';
import { countTextures, crowded } from '../lib/textures.mjs';
import { browserSlot, devServer } from '../lib/dev-server.mjs';
import { patiently } from '../lib/patience.mjs';
import { Fingers, PHONE, phoneGraphics } from '../lib/phone.mjs';
import { programTab } from '../../native/tab.mjs';
import { Session } from './play/session.mjs';

await patiently(fileURLToPath(import.meta.url), process.argv.slice(2), 'npm run -s play --');

const { values: o } = parseArgs({
  options: {
    phone: { type: 'boolean', default: false }, program: { type: 'string' }, 'no-webgpu': { type: 'boolean', default: false }, url: { type: 'string' }, steps: { type: 'string' }, at: { type: 'string' }, out: { type: 'string', short: 'o', default: 'shots/play' },
    size: { type: 'string', default: '854x480' }, quality: { type: 'string', default: 'low' }, query: { type: 'string', default: '' }, limit: { type: 'string', default: '1500' }, stay: { type: 'string', default: '0' }, more: { type: 'string' },
  },
});
const out = resolve(process.cwd(), o.out);
const [width, height] = o.size.split('x').map(Number);

const playwright = loadPlaywright();

const base = o.url ?? (o.program ? 'http://program/index.html' : `${await devServer()}/index.html`);
const release = await browserSlot('heavy');
const browser = o.program ? await playwright.chromium.launch() : await launchBrowser(playwright);
const tab = o.program ? await programTab(browser, resolve(o.program), { width, height }) : await browser.newPage(o.phone ? PHONE : { viewport: { width, height } });
if (o.phone) await tab.addInitScript(phoneGraphics, !o['no-webgpu']);
if (!o.program) await tab.addInitScript(countTextures);
const deadline = performance.now() + Number(o.limit) * 1000, g = new Session(tab, out, deadline);
await g.prepare();
if (o.phone) g.fingers = await Fingers.on(tab);
const complaints = new Map();
const complain = (text) => complaints.set(text.slice(0, 300), (complaints.get(text.slice(0, 300)) ?? 0) + 1);
tab.on('console', (m) => m.type() === 'error' && complain(m.text()));
tab.on('pageerror', (e) => complain(`uncaught: ${e.stack || e.message}`));
tab.on('response', (r) => r.status() >= 400 && complain(`${r.status()} ${new URL(r.url()).pathname}`));

const STEPS = {
  async start() {
    await tab.goto(`${base}${base.includes('?') ? '&' : '?'}quality=${o.quality}${o.query ? `&${o.query}` : ''}`, { waitUntil: 'commit' });
    if (!await g.until(() => window.owi?.services.tryGet('menus')?.current === 'start', null, 420)) return [false, `no start screen; ${await g.eval(() => document.body.innerText.slice(0, 120)).catch(() => 'page is busy')}`];
    const bad = await g.eval(() => [...window.owi.reports.values()].filter((r) => r.state !== 'running').map((r) => `${r.id} ${r.state}: ${r.reason ?? ''}`));
    await tab.screenshot({ path: `${out}-menu.png`, timeout: 120000 }).catch(() => {});
    await g.eval(() => window.owi.events.on('game:started', () => (window.__started = true)));
    await tab.getByText('Yeni oyun').first().click({ timeout: 60000 });
    // A second question ("are you sure?") only comes up when there is a save, which a fresh browser does not have.
    const started = await g.until(() => window.__started === true, null, 60);
    const drawn = await g.until((n) => window.owi.time.frame > n, await g.eval(() => window.owi.time.frame + 6), 240);
    const seconds = await g.eval(() => performance.now() / 1000);
    // From here on the clock belongs to the steps.
    await g.eval(() => window.__qa.freeze());
    if (o.at) await g.go(o.at.split(',').map(Number));
    return [started && drawn && !bad.length, `${await g.eval(() => window.owi.reports.size)} modules, ${seconds.toFixed(0)} s${bad.length ? `; not running: ${bad.join(', ')}` : ''}${started ? '' : '; "new game" does nothing'}`];
  },
  async tutorial() {
    // A new game asks whether the player wants to be shown around. The skip key says no; a question that has just appeared may not listen yet.
    const asks = () => !!window.owi.services.tryGet('dialog')?.open;
    const asked = await g.run(3, asks);
    let tries = 0;
    while (tries < 5 && (await g.eval(asks))) {
      tries++;
      await g.tap('skip');
      await g.run(0.6);
    }
    return [!(await g.eval(asks)), `${asked ? 'asked' : 'did not ask'}, the skip key was pressed ${tries} times`];
  },
  async walk() {
    const here = () => ({ ...window.__qa.player.position, mode: window.__qa.player.mode });
    const a = await g.eval(here);
    await g.hold('move-y', () => g.run(2));
    const b = await g.eval(here), way = Math.hypot(b.x - a.x, b.z - a.z);
    return [way > 3, `${way.toFixed(1)} m in 2 s, height ${a.y.toFixed(1)} -> ${b.y.toFixed(1)}, ${b.mode}`];
  },
  async home() {
    // The rooms float high above the city. The streets below are given up some real seconds after the door has closed, and the player must not mind.
    await g.eval(() => window.__qa.wait(window.owi.services.get('interiors').enter('home-cihangir')));
    for (let i = 0; i < 25; i++) {
      await g.run(1);
      await tab.waitForTimeout(600);
    }
    const here = () => ({ ...window.__qa.player.position }), ways = [];
    const below = await g.eval(() => window.owi.services.get('world').isReady(window.__qa.player.position.x, window.__qa.player.position.z, 4));
    for (const key of ['move-y', '-move-y', 'move-x', '-move-x']) {
      const a = await g.eval(here);
      await g.hold(key, () => g.run(0.8));
      const b = await g.eval(here);
      ways.push(Math.hypot(b.x - a.x, b.z - a.z));
    }
    await g.picture('home', { frames: 6 });
    await g.eval(() => window.__qa.wait(window.owi.services.get('interiors').leave()));
    // A wall may be in one of the ways.
    return [ways.filter((w) => w > 0.8).length >= 3, `W S A D in the flat: ${ways.map((w) => w.toFixed(1)).join(', ')} m; the street below is ${below ? 'still there' : 'given up'}`];
  },
  async cheat() {
    // `money` has a P (photo), `flying cars` a C (crouch): after either one the player stands and time goes on.
    const typed = async (find) => {
      const code = await g.eval((what) => {
        window.__cheat = null;
        window.__cheats ??= window.owi.events.on('cheat:used', (e) => (window.__cheat = e));
        return window.owi.services.get('cheats').all.find((c) => new RegExp(what).test(c.code))?.code;
      }, find);
      for (const letter of code) {
        await tab.keyboard.press(`Key${letter}`, { delay: 5 });
        await g.run(0.05);
      }
      const used = await g.run(2, () => !!window.__cheat);
      await g.run(1);
      const free = await g.eval(() => !window.owi.time.paused && !window.__qa.player.crouching && window.__qa.player.mode === 'foot' && window.__qa.player.character.animation === 'idle');
      return { ok: !!used && free, text: `${code} ${used ? 'works' : 'does NOT work'}${free ? '' : ', the player is not free afterwards'}` };
    };
    const money = () => g.eval(() => window.owi.services.tryGet('economy')?.money ?? null);
    const before = await money(), a = await typed('^PARA'), after = await money(), b = await typed('^UCAN'), c = await typed('^UCAN');
    return [a.ok && b.ok && c.ok, `${a.text}: ${before} -> ${after} lira; ${b.text}, off again: ${c.text}`];
  },
  async map() {
    const code = await g.key('map'), menu = () => window.owi.services.get('menus').current ?? (window.owi.services.get('input').context === 'map' ? 'map' : null);
    await g.tap('map');
    await g.run(1.5);
    const open = await g.eval(menu);
    await g.picture('map-open');
    await g.tap('Escape');
    await g.run(0.5);
    const left = await g.eval(menu);
    if (left) await g.eval(() => window.owi.services.get('menus').close());
    return [!!open && !left, `${code} opens "${open}"${left ? `, Escape leaves "${left}" open` : ''}`];
  },
  async city() {
    await g.go(o.at ? o.at.split(',').map(Number) : [41.03555, 28.98395]);
    await g.run(6);
    await g.picture('city');
    const seen = await g.eval(() => {
      const s = window.owi.services, p = s.get('player').position, entities = s.tryGet('entities');
      const count = (kind, radius) => entities?.near(p, radius, [kind]).length ?? 0;
      return { people: count('npc', 120), vehicles: count('vehicle', 250), animals: count('animal', 120), trains: count('train', 1500), ...s.get('render').stats };
    });
    return [seen.vehicles > 0 && seen.people > 0, JSON.stringify(seen)];
  },
  async night() {
    await g.eval(() => window.owi.services.get('environment').setTime(21.5));
    await g.run(1);
    await g.picture('night');
    return [true, JSON.stringify(await g.eval(() => window.owi.services.get('render').stats))];
  },
};

/** The steps of all files in play/, fresh from the disk. Without --steps only those for the keyboard are played. */
async function load() {
  Object.setPrototypeOf(g, (await import(`./play/session.mjs?${Date.now()}`)).Session.prototype);
  const files = readdirSync(new URL('./play/', import.meta.url)).map((f) => f.replace(/\.mjs$/, '')).filter((f, i, all) => f !== 'session' && f !== 'README.md' && all.indexOf(f) === i);
  const parts = await Promise.all(files.map(async (name) => [name, (await import(`./play/${name}.mjs?${Date.now()}`))[name]]));
  if (o.more) parts.push(['more', (await import(`${pathToFileURL(resolve(process.cwd(), o.more)).href}?${Date.now()}`)).more]);
  const { start, tutorial, walk, ...rest } = STEPS, groups = Object.fromEntries(parts.filter(([, steps]) => steps));
  return { steps: Object.assign({ start, tutorial, walk }, ...Object.values(groups), rest), groups };
}

let failed = 0;
/** False when it makes no sense to go on. */
async function perform(names) {
  const { steps, groups } = await load();
  const wanted = names.length ? names.flatMap((name) => (groups[name] ? Object.keys(groups[name]) : name)) : Object.keys(steps).filter((name) => !name.startsWith('film-') && (o.phone || !/^(s|touch)-/.test(name)));
  // A new game asks whether the player wants to be shown around and waits for the answer.
  if (wanted.includes('start') && wanted.length > 1 && !wanted.includes('tutorial')) wanted.splice(wanted.indexOf('start') + 1, 0, 'tutorial');
  for (const name of wanted) if (!steps[name]) console.log(`No step "${name}"; there are ${Object.keys(steps).join(', ')}, and the groups ${Object.keys(groups).join(', ')}`);
  for (const name of wanted) {
    const t = performance.now();
    let ok = false, text = 'unknown';
    try {
      if (steps[name]) [ok, text] = await steps[name](g);
    } catch (error) {
      text = String(error.message).slice(0, 400);
    }
    if (!ok) {
      failed++;
      const hits = await g.eval(() => window.__hits?.splice(0).join(', ')).catch(() => '');
      if (hits) text += `; hurt: ${hits}`;
    }
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(10)} ${text}  (${((performance.now() - t) / 1000).toFixed(0)} s)`);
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
  // While steps are being written: the game stays open for the names somebody writes into <out>.next.
  const next = `${out}.next`;
  for (let idle = performance.now(); going && performance.now() - idle < Number(o.stay) * 1000; await tab.waitForTimeout(500)) {
    if (!existsSync(next)) continue;
    const names = readFileSync(next, 'utf8').trim().split(/[\s,]+/);
    rmSync(next);
    console.log(`--- ${names.join(', ')}`);
    going = await perform(names);
    idle = performance.now();
  }
  for (const [label, names] of await crowded(tab, 17).catch(() => [])) complain(`${label} reads ${names.length} textures, 16 are safe: ${names.join(', ')}`);
  if (complaints.size) console.log(`\n${complaints.size} different error messages:`);
  for (const [text, n] of [...complaints].slice(0, 25)) console.log(`${String(n).padStart(4)} x ${text.replace(/\s+/g, ' ')}`);
} finally {
  if (o.program) await tab.close();
  await browser.close().catch(() => {});
  release();
}
process.exit(failed ? 1 : 0);
