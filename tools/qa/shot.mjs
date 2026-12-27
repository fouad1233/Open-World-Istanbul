#!/usr/bin/env node
/**
 * The eyes of the project: pictures of models, of the running game and of any page.
 *
 *   npm run -s shot -- model src/content/vehicles/x/index.ts [--views front-right,right,back] [--lod 1] [--night] [-o out.png]
 *   npm run -s shot -- game --at 41.0256,28.9741 [--heading 90] [--pitch -5] [--height 2] [--time 18.5] [-o out.png]
 *   npm run -s shot -- game --vehicles taxi,city-bus --at 41.00655,28.97560 --heading 110      these vehicles side by side in the city
 *   npm run -s shot -- page dev/other.html [-o out.png]
 *
 * Several places in one session (start-up counts once): --tour <file>, one view per line:
 *   square  at=41.0054,28.9768 heading=20 height=1.7 time=18
 *   square-off  at=41.0054,28.9768 heading=20 height=1.7 time=18 set=ambient_occlusion:0;bloom:0      the same view with switches of the F3 panel changed
 * The pictures are saved as <out>-<name>.png.
 * `strip=normal` next to `set=` takes a technique out of the picture for that view alone (noise, normal, roughness, ao, sky, sss, shadows; strip.mjs).
 *
 * `--textures 12` also lists the materials that read 12 or more textures; more than 16 is always reported, such things are not drawn on many cards.
 *
 * `--draft` draws small and in low quality, about five times faster: use it while you work, the full picture at the end.
 * A tour with more than three views is a draft unless you say `--final`.
 * Waits for `window.__shot.done` or `window.__shot.error`. Prints the page's report as one line of JSON.
 * A command never waits longer than four minutes: "NOT READY" means the picture is still being made, `--wait <name>` looks again.
 */
import { createRequire } from 'node:module';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { launchBrowser } from '../lib/browser.mjs';
import { countTextures, crowded } from '../lib/textures.mjs';
import { browserSlot, devServer, ROOT } from '../lib/dev-server.mjs';
import { patiently } from '../lib/patience.mjs';

await patiently(fileURLToPath(import.meta.url), process.argv.slice(2), 'npm run -s shot --');

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', short: 'o' }, size: { type: 'string' }, dpr: { type: 'string', default: '1' },
    views: { type: 'string' }, lod: { type: 'string' }, night: { type: 'boolean' }, export: { type: 'string' }, seed: { type: 'string' },
    paint: { type: 'string' }, livery: { type: 'string' }, nodes: { type: 'string' }, zoom: { type: 'string' }, focus: { type: 'string' }, nohuman: { type: 'boolean' },
    at: { type: 'string' }, heading: { type: 'string' }, pitch: { type: 'string' }, height: { type: 'string' }, time: { type: 'string' }, weather: { type: 'string' },
    only: { type: 'string' }, disable: { type: 'string' }, query: { type: 'string' }, webgl: { type: 'boolean' }, timeout: { type: 'string', default: '180' }, eval: { type: 'string' }, quiet: { type: 'boolean' },
    draft: { type: 'boolean' }, final: { type: 'boolean' }, tour: { type: 'string' }, textures: { type: 'string', default: '17' }, vehicles: { type: 'string' }, help: { type: 'boolean', short: 'h' },
  },
});
const [mode, target] = positionals;
if (o.help || !['model', 'game', 'page'].includes(mode)) {
  console.log('npm run -s shot -- model <file.ts> [--views front,back,right,left,top,bottom,front-right,front-left,back-right,back-left,eye-front,eye-side] [--lod 0|1|2] [--night] [--export name] [--zoom 2] [--focus x,y,z] [--nodes door:0:1:0] [-o out.png]\n'
    + 'npm run -s shot -- game --at <lat,lon> [--heading deg] [--pitch deg] [--height m] [--time h] [--weather id] [--vehicles taxi,ufo] [--only a,b] [--disable a,b] [--tour views.txt] [--eval js] [-o out.png]\n'
    + 'npm run -s shot -- page <path> [-o out.png]\nCommon: --draft (small and fast, for work in progress) --size 1280x720 --timeout 180 --webgl --wait <name of a run that was not ready>');
  process.exit(o.help ? 0 : 1);
}

const params = new URLSearchParams(o.query ?? '');
params.set('shot', '1');
const copy = (...names) => names.forEach((n) => o[n] !== undefined && params.set(n, o[n] === true ? '1' : o[n]));
let page;
if (mode === 'model') {
  if (!target) throw new Error('Which file?');
  params.set('src', `/${relative(ROOT, resolve(process.cwd(), target))}`);
  copy('views', 'lod', 'night', 'export', 'seed', 'paint', 'livery', 'nodes', 'zoom', 'focus', 'nohuman', 'webgl');
  page = 'dev/viewer.html';
} else if (mode === 'game') {
  copy('at', 'heading', 'pitch', 'height', 'time', 'weather', 'only', 'disable', 'webgl', 'vehicles');
  page = 'index.html';
} else {
  copy('webgl');
  page = target;
}
const views = o.tour ? readFileSync(resolve(process.cwd(), o.tour), 'utf8').split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#')) : [];
// A view in full quality keeps a browser busy for about a minute, a draft for ten seconds, and everybody waits in the same queue.
if (views.length > 3 && !o.final && !o.draft && !o.size) {
  o.draft = true;
  console.log('More than three views: drawn as a draft. For the final look choose up to three views, or say --final.');
}
if (o.draft) params.set('quality', params.get('quality') ?? 'low');
const [width, height] = (o.size ?? (o.draft ? '960x540' : '1280x720')).split('x').map(Number);
const stamp = `${mode}-${(target ?? o.at ?? 'x').replace(/[^\w.-]+/g, '_').slice(-60)}`;
const out = o.out ? (isAbsolute(o.out) ? o.out : resolve(process.cwd(), o.out)) : join(ROOT, 'shots', `${stamp}.png`);
mkdirSync(dirname(out), { recursive: true });

if (views.length && !params.has('at')) params.set('at', /at=(\S+)/.exec(views[0])?.[1] ?? '');
const base = await devServer();

/** Several people edit the same tree: a page that cannot even load is reported at once instead of blocking a browser for minutes. */
class Unloadable extends Error {}

const clock = (since) => ((performance.now() - since) / 1000).toFixed(1);

async function picture(playwright) {
  const asked = performance.now();
  const release = await browserSlot(mode === 'model' ? 'light' : 'heavy');
  const began = performance.now();
  let browser;
  let failed = false;
  try {
    browser = await launchBrowser(playwright);
    const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(o.dpr) });
    await tab.addInitScript(countTextures);
    const seen = new Set();
    let give = () => {};
    const unloadable = new Promise((_, reject) => {
      give = (text) => reject(new Unloadable(text));
    });
    unloadable.catch(() => {});
    tab.on('console', (m) => {
      const text = m.text().slice(0, 600);
      if (o.quiet || !['error', 'warning'].includes(m.type()) || seen.has(text) || /GPU stall|Automatic fallback/.test(text)) return;
      seen.add(text);
      if (seen.size <= 15) console.error(`[${m.type()}] ${text}`);
    });
    tab.on('pageerror', (e) => {
      const text = (e.stack || e.message || String(e)).slice(0, 900);
      if (/does not provide an export|^SyntaxError|error loading dynamically|Failed to resolve/.test(`${e.name}: ${e.message}\n${text}`)) give(text || e.message);
      else console.error(`[pageerror] ${text}`);
    });
    tab.on('response', async (r) => {
      if (r.status() === 404 && r.url().startsWith(base)) console.error(`404 ${r.url().slice(base.length)}`);
      if (r.status() < 500 || !r.url().startsWith(base)) return;
      const why = `${r.url().slice(base.length)} does not compile: ${(await r.text().catch(() => '')).replace(/<[^>]+>|\\u001b\[\d+m/g, ' ').replace(/\s+/g, ' ').slice(0, 500)}`;
      // In the game a broken module is skipped; only a broken start file stops everything.
      if (mode === 'game') await tab.waitForFunction('window.owi', null, { timeout: 15000 }).then(() => console.error(why), () => give(why));
      else give(why);
    });
    await tab.goto(`${base}/${page}?${params}`, { waitUntil: 'commit' });
    const ready = tab.waitForFunction('window.__shot && (window.__shot.done || window.__shot.error)', null, { timeout: Number(o.timeout) * 1000, polling: 200 }).catch(() => {
      failed = true;
      console.error(`No picture after ${o.timeout} s; saving what is on the screen.`);
    });
    await Promise.race([ready, unloadable]);
    if (o.eval) console.log('eval:', JSON.stringify(await tab.evaluate(o.eval)));
    for (const line of views) {
      const [name, ...rest] = line.split(/\s+/), t = performance.now(), file = out.replace(/(\.png)?$/, `-${name}.png`);
      const wishes = rest.find((r) => r.startsWith('set='))?.slice(4) ?? '';
      const stripped = rest.find((r) => r.startsWith('strip='))?.slice(6).split(',') ?? [];
      const report = await tab.evaluate(async ([q, wanted, without]) => {
        // Switches of the F3 panel by their label, `_` for spaces; what the last view changed goes back first.
        const items = window.owi.context.debug.items.filter((i) => i.set), label = (i) => i.label.replaceAll(' ', '_'), changed = (window.__changed ??= new Map());
        for (const [item, value] of changed) item.set(value);
        changed.clear();
        for (const wish of wanted.split(';').filter(Boolean)) {
          const [what, value] = wish.split(':'), item = items.find((i) => label(i) === what);
          if (!item) throw new Error(`no switch "${what}" on the F3 panel, only ${items.map(label).join(' ')}`);
          changed.set(item, item.get());
          item.set(item.kind === 'toggle' ? value !== '0' : Number(value));
        }
        window.__stripped?.restore();
        window.__stripped = null;
        window.owi.halt();
        window.owi.run();
        let r = await window.__view(q);
        if (without.length) {
          const { strip } = await import('/tools/qa/strip.mjs');
          window.__stripped = await strip(without);
        }
        // New shaders are built over the next pictures; the sky paints again with the second look at the place.
        const built = async () => {
          const render = window.owi.context.services.get('render');
          for (let calm = 0, tries = 0; calm < 8 && tries < 1500; tries++) {
            await new Promise((done) => setTimeout(done, 120));
            calm = render.compiling ? 0 : calm + 1;
          }
        };
        await built();
        r = await window.__view(q);
        await built();
        window.owi.halt();
        return { ...r, stripped: window.__stripped?.touched };
      }, [rest.filter((r) => !/^(set|strip)=/.test(r)).join('&'), wishes, stripped]);
      await tab.screenshot({ path: file, timeout: 120000 });
      console.log(`${file}  (${clock(t)} s) ${JSON.stringify({ drawCalls: report.drawCalls, triangles: report.triangles, loading: report.loading, settled: report.settled, stripped: report.stripped })}`);
    }
    for (const [label, names] of await crowded(tab, Number(o.textures))) console.error(`${label} reads ${names.length} textures (16 are safe): ${names.join(', ')}`);
    if (views.length) return !failed;
    const state = await tab.evaluate('window.__shot ?? {}');
    if (state.error) {
      failed = true;
      console.error(state.error);
    } else if (state.done) {
      const broken = state.done.failed?.filter((f) => f.includes('dynamically imported module'));
      if (broken?.length) throw new Unloadable(`modules without code: ${broken.map((f) => f.split(':')[0]).join(', ')}`);
      console.log(JSON.stringify(state.done));
    }
    const drawn = performance.now();
    // Without this the game keeps drawing slow software frames and the picture waits in line behind them.
    await tab.evaluate('window.owi?.halt?.()');
    await tab.screenshot({ path: out, timeout: 60000 });
    console.log(`${out}  (waited ${((began - asked) / 1000).toFixed(1)} s for a browser, page ${((drawn - began) / 1000).toFixed(1)} s, saving ${clock(drawn)} s)`);
    return !failed;
  } finally {
    await browser?.close().catch(() => {});
    release();
  }
}

// Playwright is installed globally in the container and locally for contributors who add it.
let playwright;
try {
  playwright = createRequire(import.meta.url)('playwright');
} catch {
  playwright = createRequire(`${process.execPath}/../../lib/node_modules/`)('playwright');
}
for (const pause of [8, 20, 0]) {
  try {
    process.exit((await picture(playwright)) ? 0 : 1);
  } catch (error) {
    if (!(error instanceof Unloadable)) throw error;
    console.error(`The page cannot load, somebody may be editing a shared file: ${error.message}`);
    if (!pause) process.exit(1);
    console.error(`Trying again in ${pause} s...`);
    await new Promise((r) => setTimeout(r, pause * 1000));
  }
}
