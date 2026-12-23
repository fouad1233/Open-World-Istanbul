#!/usr/bin/env node
/**
 * The eyes of the project: pictures of models, of the running game and of any page.
 *
 *   npm run -s shot -- model src/content/vehicles/x/index.ts [--views front-right,right,back] [--lod 1] [--night] [-o out.png]
 *   npm run -s shot -- game --at 41.0256,28.9741 [--heading 90] [--pitch -5] [--height 2] [--time 18.5] [-o out.png]
 *   npm run -s shot -- page dev/other.html [-o out.png]
 *
 * Waits for `window.__shot.done` or `window.__shot.error`. Prints the page's report as one line of JSON.
 */
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { dirname, isAbsolute, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { browserSlot, devServer, ROOT } from '../lib/dev-server.mjs';

const { values: o, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    out: { type: 'string', short: 'o' }, size: { type: 'string', default: '1280x720' }, dpr: { type: 'string', default: '1' },
    views: { type: 'string' }, lod: { type: 'string' }, night: { type: 'boolean' }, export: { type: 'string' }, seed: { type: 'string' },
    paint: { type: 'string' }, livery: { type: 'string' }, nodes: { type: 'string' }, zoom: { type: 'string' }, focus: { type: 'string' }, nohuman: { type: 'boolean' },
    at: { type: 'string' }, heading: { type: 'string' }, pitch: { type: 'string' }, height: { type: 'string' }, time: { type: 'string' }, weather: { type: 'string' },
    only: { type: 'string' }, disable: { type: 'string' }, query: { type: 'string' }, webgl: { type: 'boolean' }, timeout: { type: 'string', default: '90' }, eval: { type: 'string' }, quiet: { type: 'boolean' },
    help: { type: 'boolean', short: 'h' },
  },
});
const [mode, target] = positionals;
if (o.help || !['model', 'game', 'page'].includes(mode)) {
  console.log('npm run -s shot -- model <file.ts> [--views front,back,right,left,top,bottom,front-right,front-left,back-right,back-left,eye-front,eye-side] [--lod 0|1|2] [--night] [--export name] [--zoom 2] [--focus x,y,z] [--nodes door:0:1:0] [-o out.png]\n'
    + 'npm run -s shot -- game --at <lat,lon> [--heading deg] [--pitch deg] [--height m] [--time h] [--weather id] [--only a,b] [--disable a,b] [--eval js] [-o out.png]\n'
    + 'npm run -s shot -- page <path> [-o out.png]\nCommon: --size 1280x720 --timeout 90 --webgl');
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
  copy('at', 'heading', 'pitch', 'height', 'time', 'weather', 'only', 'disable', 'webgl');
  page = 'index.html';
} else {
  copy('webgl');
  page = target;
}
const [width, height] = o.size.split('x').map(Number);
const stamp = `${mode}-${(target ?? o.at ?? 'x').replace(/[^\w.-]+/g, '_').slice(-60)}`;
const out = o.out ? (isAbsolute(o.out) ? o.out : resolve(process.cwd(), o.out)) : join(ROOT, 'shots', `${stamp}.png`);
mkdirSync(dirname(out), { recursive: true });

const base = await devServer();
const release = await browserSlot();
let browser;
let failed = false;
try {
  // Playwright is installed globally in the container and locally for contributors who add it.
  const require = createRequire(import.meta.url);
  let playwright;
  try {
    playwright = require('playwright');
  } catch {
    playwright = createRequire(`${process.execPath}/../../lib/node_modules/`)('playwright');
  }
  browser = await playwright.chromium.launch({
    args: ['--enable-unsafe-webgpu', '--enable-features=Vulkan', '--use-vulkan=swiftshader', '--use-angle=vulkan', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'],
  });
  const tab = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: Number(o.dpr) });
  const seen = new Set();
  tab.on('console', (m) => {
    const text = m.text().slice(0, 600);
    if (o.quiet || !['error', 'warning'].includes(m.type()) || seen.has(text) || /GPU stall|Automatic fallback/.test(text)) return;
    seen.add(text);
    if (seen.size <= 15) console.error(`[${m.type()}] ${text}`);
  });
  tab.on('pageerror', (e) => console.error(`[pageerror] ${(e.stack ?? e.message).slice(0, 900)}`));
  await tab.goto(`${base}/${page}?${params}`, { waitUntil: 'commit' });
  const limit = Number(o.timeout) * 1000;
  await tab.waitForFunction('window.__shot && (window.__shot.done || window.__shot.error)', null, { timeout: limit, polling: 200 }).catch(() => {
    failed = true;
    console.error(`No picture after ${o.timeout} s; saving what is on the screen.`);
  });
  if (o.eval) console.log('eval:', JSON.stringify(await tab.evaluate(o.eval)));
  const state = await tab.evaluate('window.__shot ?? {}');
  if (state.error) {
    failed = true;
    console.error(state.error);
  } else if (state.done) console.log(JSON.stringify(state.done));
  await tab.screenshot({ path: out, timeout: 60000 });
  console.log(out);
} finally {
  await browser?.close().catch(() => {});
  release();
}
process.exit(failed ? 1 : 0);
