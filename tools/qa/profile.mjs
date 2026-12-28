#!/usr/bin/env node
/**
 * Where does the time of the start go, and what makes the picture stutter afterwards?
 *
 *   npm run -s profile                                  build, open, wait for the start menu
 *   npm run -s profile -- --walk 300                    then walk 300 m along Istiklal Street with real keys
 *   npm run -s profile -- --drive 2000 --fly 2000       then Barbaros Boulevard at 80 km/h, then over the Bosphorus at 200 km/h
 *   npm run -s profile -- --walk 100 --heap             also: who asks for memory while moving, the food of the garbage collector
 *   npm run -s profile -- --dist /tmp/x                 keep the build there; an existing one is used again (--build makes a new one)
 *   npm run -s profile -- --json before.json            save the numbers; --against before.json prints both
 *   npm run -s profile -- --dist /tmp/new --versus /tmp/old --rounds 2     two builds in turn, the only fair comparison on a shared machine
 *   npm run -s profile -- --triangles [--presets low,high] [--places taksim,levent] [--json f] [--against f]     what is drawn, by pass and module
 *   npm run -s profile -- --card [--screens medium,phone] [--places taksim,galata,istiklal] [--pictures 10] [--webgl] [--live] [--json f] [--against f]     what a picture costs the card, by material; --live = of the development server
 *   npm run -s profile -- --mbit 50 --ping 30           a slower line, shared by all files
 *
 * The graphics card is left out: WebGPU calls that draw, upload or compile do nothing (`--draw` lets the software card work).
 * So the times are those of our own code and of three.js. Processor time counts; wall time depends on who else uses the machine.
 */
import { createRequire } from 'node:module';
import { createReadStream, existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { gzipSync } from 'node:zlib';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { launchBrowser } from '../lib/browser.mjs';
import { browserSlot, devServer, ROOT } from '../lib/dev-server.mjs';
import { patiently } from '../lib/patience.mjs';
import { answerQuestions, followTrack, travel, watchShaders } from './profile-moves.mjs';
import { readHeap, readProfile, sorted, waiting } from './profile-read.mjs';

await patiently(fileURLToPath(import.meta.url), process.argv.slice(2), 'npm run -s profile --');

const { values: o } = parseArgs({
  options: {
    dist: { type: 'string', default: join(tmpdir(), 'owi-profile-dist') }, build: { type: 'boolean' }, walk: { type: 'string' }, drive: { type: 'string' }, fly: { type: 'string' }, heap: { type: 'boolean' }, json: { type: 'string' }, against: { type: 'string' },
    quality: { type: 'string', default: 'high' }, query: { type: 'string', default: '' }, mbit: { type: 'string' }, ping: { type: 'string', default: '0' }, draw: { type: 'boolean' }, card: { type: 'boolean' }, live: { type: 'boolean' }, webgl: { type: 'boolean' }, screens: { type: 'string', default: 'medium,phone' }, pictures: { type: 'string', default: '10' },
    versus: { type: 'string' }, rounds: { type: 'string', default: '2' }, top: { type: 'string', default: '25' }, limit: { type: 'string', default: '200' },
    line: { type: 'string', default: 't2' }, triangles: { type: 'boolean' }, presets: { type: 'string', default: 'low,medium,high' }, places: { type: 'string' },
  },
});
const dist = resolve(process.cwd(), o.dist), top = Number(o.top), sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (!o.live && (o.build || !existsSync(join(dist, 'index.html')))) {
  const { build } = await import('vite');
  await build({ root: ROOT, logLevel: 'error', build: { outDir: dist, emptyOutDir: true, minify: false, sourcemap: 'hidden', copyPublicDir: false } });
}

// --- the line: our own server, so that files asked for by workers are seen too
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.wasm': 'application/wasm', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
/** Compressed like GitHub Pages does it. */
const packed = new Map();
let files = [], shown = dist;
const bytesPerMs = o.mbit ? Number(o.mbit) * 125 : Infinity;
let began = 0, lineFree = 0;
const server = createServer(async (req, res) => {
  const path = decodeURIComponent(req.url.split('?')[0]).replace(/^\/$/, '/index.html');
  const file = [join(shown, path), join(ROOT, 'public', path)].find((f) => !path.includes('..') && existsSync(f) && statSync(f).isFile());
  if (Number(o.ping)) await sleep(Number(o.ping));
  if (!file) return res.writeHead(404).end();
  const small = /\.(js|json|css|html|svg)$/.test(file);
  if (small && !packed.has(file)) packed.set(file, gzipSync(readFileSync(file), { level: 6 }));
  const size = small ? packed.get(file).length : statSync(file).size, entry = { path: path.slice(1), size, from: performance.now() - began, to: 0 };
  entry.again = files.some((f) => f.path === entry.path);
  files.push(entry);
  res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Content-Length': size, 'Cache-Control': 'max-age=600', ...(small && { 'Content-Encoding': 'gzip' }) });
  res.on('finish', () => (entry.to = performance.now() - began));
  if (bytesPerMs === Infinity) return small ? res.end(packed.get(file)) : createReadStream(file).pipe(res);
  for await (const part of small ? [packed.get(file)] : createReadStream(file)) {
    const now = performance.now();
    lineFree = Math.max(lineFree, now) + part.length / bytesPerMs;
    if (lineFree - now > 1) await sleep(lineFree - now);
    res.write(part);
  }
  res.end();
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const base = `http://127.0.0.1:${server.address().port}/index.html`;

/** Runs before the page's own code: notes when things happen, and takes the graphics card away. */
function prepare(card) {
  const marks = (window.__marks = []);
  const mark = (name) => marks.push([name, performance.now()]);
  let kernel;
  Object.defineProperty(window, 'owi', {
    configurable: true, get: () => kernel,
    set: (value) => {
      kernel = value;
      mark('code of the kernel');
      kernel.events.once('kernel:ready', () => mark('all modules started'));
      const timer = setInterval(() => {
        const { services } = kernel;
        if (services.tryGet('menus')?.current !== 'start' || services.tryGet('loading')?.visible) return;
        mark('start menu');
        clearInterval(timer);
      }, 30);
    },
  });
  if (card || !window.GPUQueue) return;
  const nothing = (type, ...names) => names.forEach((n) => n in type.prototype && (type.prototype[n] = () => undefined));
  nothing(GPUQueue, 'submit', 'writeBuffer', 'writeTexture', 'copyExternalImageToTexture');
  GPUQueue.prototype.onSubmittedWorkDone = () => Promise.resolve();
  nothing(GPURenderPassEncoder, 'setBindGroup', 'draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect', 'multiDrawIndirect', 'multiDrawIndexedIndirect', 'setPipeline', 'executeBundles');
  nothing(GPURenderBundleEncoder, 'setBindGroup', 'draw', 'drawIndexed', 'drawIndirect', 'drawIndexedIndirect', 'setPipeline');
  nothing(GPUComputePassEncoder, 'setBindGroup', 'dispatchWorkgroups', 'dispatchWorkgroupsIndirect', 'setPipeline');
  const thing = () => ({ label: '', getBindGroupLayout: () => ({}), getCompilationInfo: () => Promise.resolve({ messages: [] }) });
  Object.assign(GPUDevice.prototype, {
    createShaderModule: thing, createBindGroup: thing, createRenderPipeline: thing, createComputePipeline: thing,
    createRenderPipelineAsync: () => Promise.resolve(thing()), createComputePipelineAsync: () => Promise.resolve(thing()),
  });
}

let playwright;
try {
  playwright = createRequire(import.meta.url)('playwright');
} catch {
  playwright = createRequire(`${process.execPath}/../../lib/node_modules/`)('playwright');
}
const live = o.live && `${await devServer()}/index.html`, release = await browserSlot('heavy'), browser = await launchBrowser(playwright), deadline = performance.now() + Number(o.limit) * 1000;
if (o.triangles || o.card) {
  const file = (name) => name && resolve(process.cwd(), name), json = file(o.json), against = file(o.against), places = o.places?.split(',');
  try {
    if (o.card) {
      const { card, PLACES } = await import('./profile-card.mjs');
      await card({ browser, base: live || base, screens: o.screens.split(','), places: places ?? Object.keys(PLACES), json, against, query: o.query, pictures: Number(o.pictures), webgl: o.webgl });
    } else {
      const { triangles, PLACES } = await import('./profile-triangles.mjs');
      await triangles({ browser, base: live || base, prepare, levels: o.presets.split(','), places: places ?? Object.keys(PLACES), json, against, query: o.query });
    }
  } finally {
    await browser.close().catch(() => {});
    release();
    server.close();
  }
  process.exit(0);
}
const errors = new Map();
const complain = (text) => errors.set(text.slice(0, 240), (errors.get(text.slice(0, 240)) ?? 0) + 1);

/** One visit in a fresh browser profile, up to the start menu. */
async function visit(folder) {
  shown = folder;
  files = [];
  const context = await browser.newContext({ viewport: { width: 1280, height: 720 } }), tab = await context.newPage();
  tab.on('console', (m) => m.type() === 'error' && complain(m.text()));
  tab.on('pageerror', (e) => complain(`uncaught: ${e.message}`));
  await tab.addInitScript(prepare, o.draw);

  // --- profilers: one on the page, one in every worker
  const system = await browser.newBrowserCDPSession(), cdp = await tab.context().newCDPSession(tab), workers = new Map(), answers = new Map();
  let messages = 0;
  const tell = (sessionId, method, params = {}) => new Promise((done) => {
    const id = ++messages;
    answers.set(id, done);
    cdp.send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method, params }) }).catch(() => done(undefined));
  });
  cdp.on('Target.receivedMessageFromTarget', ({ message }) => {
    const { id, result } = JSON.parse(message);
    answers.get(id)?.(result);
    answers.delete(id);
  });
  const INTERVAL = { interval: 1000 };
  cdp.on('Target.attachedToTarget', ({ sessionId, targetInfo }) => {
    if (targetInfo.type !== 'worker') return;
    workers.set(sessionId, targetInfo.url);
    for (const [method, params] of [['Profiler.enable'], ['Profiler.setSamplingInterval', INTERVAL], ['Profiler.start'], ['Runtime.runIfWaitingForDebugger']]) void tell(sessionId, method, params);
  });
  cdp.on('Target.detachedFromTarget', ({ sessionId }) => workers.delete(sessionId));
  await cdp.send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: false });
  await cdp.send('Profiler.enable');
  await cdp.send('Profiler.setSamplingInterval', INTERVAL);

  /**
   * Milliseconds of processor time since the page began: main thread, workers, and the browser's own helpers (compiling, cleaning up).
   * Unlike the profiler it does not count the time in which other programs had the processor. Undefined where Linux does not say.
   */
  async function processorTime() {
    try {
      const { processInfo } = await system.send('SystemInfo.getProcessInfo'), sum = { main: 0, workers: 0, helpers: 0 };
      // Closed pages take their process with them, so the busiest one is the game.
      const { id } = processInfo.filter((p) => p.type === 'renderer').sort((x, y) => y.cpuTime - x.cpuTime)[0];
      for (const task of readdirSync(`/proc/${id}/task`)) {
        const [head, tail] = readFileSync(`/proc/${id}/task/${task}/stat`, 'utf8').split(') '), f = tail.split(' ');
        sum[task === String(id) ? 'main' : /Worker/.test(head) ? 'workers' : 'helpers'] += (Number(f[11]) + Number(f[12])) * 10;
      }
      return sum;
    } catch {
      return undefined;
    }
  }
  /**
   * Every task of the main thread with the processor time it really took, from the browser's own trace: unlike the profiler this does not
   * count the time in which other programs had the processor.
   */
  const events = [];
  let traced;
  system.on('Tracing.dataCollected', ({ value }) => value.forEach((e) => e.name === 'RunTask' && e.dur > 8000 && events.push(e)));
  system.on('Tracing.tracingComplete', () => traced?.());
  async function record(work, exact = false) {
    events.length = 0;
    if (exact) await system.send('Tracing.start', { transferMode: 'ReportEvents', traceConfig: { includedCategories: ['disabled-by-default-devtools.timeline', 'devtools.timeline'], excludedCategories: ['*'] } });
    const from = await processorTime();
    await cdp.send('Profiler.start');
    for (const id of workers.keys()) void tell(id, 'Profiler.start');
    const note = await work(), to = await processorTime(), cpu = from && to ? Object.fromEntries(Object.keys(to).map((k) => [k, to[k] - from[k]])) : { main: NaN, workers: NaN, helpers: NaN };
    const { profile } = await cdp.send('Profiler.stop');
    const inWorkers = [];
    for (const id of workers.keys()) {
      const answer = await Promise.race([tell(id, 'Profiler.stop'), sleep(8000)]);
      if (answer?.profile) inWorkers.push(readProfile(answer.profile, folder));
    }
    const main = readProfile(profile, folder);
    if (exact) {
      const done = new Promise((r) => (traced = r));
      await system.send('Tracing.end');
      await Promise.race([done, sleep(8000)]);
      // The thread of the game is the one whose tasks coincide with ours.
      const hits = new Map(), long = main.tasks.map((t) => ({ ...t, from: main.from + t.at }));
      const inside = (e) => long.filter((t) => t.from >= e.ts / 1000 - 1 && t.from < (e.ts + e.dur) / 1000);
      for (const e of events) hits.set(`${e.pid}/${e.tid}`, (hits.get(`${e.pid}/${e.tid}`) ?? 0) + inside(e).length);
      const thread = [...hits].sort((a, b) => b[1] - a[1])[0]?.[0];
      main.real = events.filter((e) => `${e.pid}/${e.tid}` === thread).map((e) => ({ ms: e.tdur / 1000, share: e.tdur / e.dur, at: e.ts / 1000 - main.from, parts: inside(e) }));
    }
    return { note, main, inWorkers, cpu };
  }
  async function until(fn, seconds) {
    const end = Math.min(performance.now() + seconds * 1000, deadline);
    while (performance.now() < end) {
      if (await tab.evaluate(fn).catch(() => false)) return true;
      await sleep(100);
    }
    return false;
  }
  // --- the start
  const started = await record(async () => {
    began = performance.now();
    await tab.goto(`${base}?quality=${o.quality}${o.query ? `&${o.query}` : ''}`, { waitUntil: 'commit' });
    return until(() => window.__marks.some(([name]) => name === 'start menu'), 180);
  });
  const marks = await tab.evaluate(() => window.__marks), reports = await tab.evaluate(() => [...window.owi.reports.values()].map((r) => ({ ...r })));
  const menuAt = marks.find(([name]) => name === 'start menu')?.[1] ?? Infinity, asked = files.filter((f) => f.from < menuAt), before = asked.filter((f) => !f.again);
  const result = {
    marks: Object.fromEntries(marks), main: started.main.total, driver: started.main.driver, workers: started.inWorkers.reduce((n, w) => n + w.total, 0),
    cpu: started.cpu, waiting: waiting(started.main, started.inWorkers), bytes: before.reduce((n, f) => n + f.size, 0), files: before.length,
    modules: Object.fromEntries(reports.map((r) => [r.id, { init: r.initMs, start: r.startMs, main: started.main.asked.get(r.id) ?? 0 }])),
    jobs: Object.fromEntries(merge(started.inWorkers, 'jobs')),
  };

  result.list = before.map((f) => [f.path, f.size, Math.round(f.from), Math.round(f.to)]);
  return { context, tab, cdp, record, until, started, marks, reports, asked, before, result };
}
const merge = (list, key) => {
  const all = new Map();
  for (const p of list) for (const [k, ms] of p[key]) all.set(k, (all.get(k) ?? 0) + ms);
  return all;
};


const mean = (list) => (typeof list[0] === 'object' ? Object.fromEntries(Object.keys(list[0]).map((k) => [k, mean(list.map((v) => v[k] ?? list[0][k]))])) : list.reduce((a, b) => a + b, 0) / list.length);
const visits = [], others = [];
for (let i = 0; i < (o.versus ? Number(o.rounds) : 1); i++) {
  if (o.versus) {
    others.push(await visit(resolve(process.cwd(), o.versus)));
    // A second game in the background would take half of the machine.
    await others.at(-1).context.close();
  }
  visits.push(await visit(dist));
  if (o.versus) console.log(`round ${i + 1}: start menu after ${[others.at(-1), visits.at(-1)].map((v) => ((v.result.marks['start menu'] ?? NaN) / 1000).toFixed(1)).join(' s before, ')} s now`);
  if (i + 1 < Number(o.rounds) && o.versus) await visits.at(-1).context.close();
}
const { tab, cdp, record, until, started, marks, reports, asked, before } = visits.at(-1), result = { ...mean(visits.map((v) => ({ ...v.result, list: 0 }))), list: visits.at(-1).result.list };

const n = (value, width = 7) => (Number.isFinite(value) ? value.toFixed(0) : '-').padStart(width);
const ours = (map) => [...map].filter(([k]) => / src\//.test(k));
const list = (map, count) => sorted(map, count).map(([k, v]) => `${n(v)} ms  ${k}`).join('\n');
const old = o.versus ? mean(others.map((v) => ({ ...v.result, list: 0 }))) : o.against && JSON.parse(readFileSync(resolve(process.cwd(), o.against), 'utf8'));
const both = (value, was, width = 8) => (old ? `${n(was ?? NaN, width)} ->` : '') + n(value, width);
if (!started.note) console.log('NO START MENU within the time.');
console.log(`== the start, quality ${o.quality}, ${o.draw ? 'software graphics card' : 'without a graphics card'}${old ? ', before -> now' : ''}`);
for (const [name] of marks) console.log(`${both(result.marks[name], old?.marks[name])} ms  ${name}`);
for (const [key, name] of [['waiting', 'nobody worked: waiting for files and timers'], ['main', 'main thread, our code and three.js'], ['workers', `workers, together (${started.inWorkers.length})`]]) console.log(`${both(result[key], old?.[key])} ms  ${name}`);
console.log(`${both(result.bytes / 1e6, old && old.bytes / 1e6)} MB  in ${result.files.toFixed(0)} files; asked for again, from the browser's cache on a real server: ${[...new Set(asked.filter((f) => f.again).map((f) => f.path))].join(', ') || 'nothing'}`);
for (const [key, name] of [['main', 'the main thread'], ['workers', 'the workers'], ['helpers', 'helpers of the browser']]) console.log(`${both(result.cpu[key], old?.cpu?.[key])} ms  real processor time of ${name}`);
console.log('== modules: init and start (wall), processor time on the main thread');
for (const r of reports.sort((a, b) => b.initMs + b.startMs - a.initMs - a.startMs).slice(0, top)) {
  const m = result.modules[r.id], w = old?.modules[r.id];
  console.log(`${r.id.padEnd(14)} init${both(m.init, w?.init)}  start${both(m.start, w?.start)}  main${both(m.main, w?.main)}${r.state === 'running' ? '' : `  ${r.state}: ${r.reason}`}`);
}
console.log(`== main thread, who asked for it\n${list(started.main.asked, top)}`);
console.log(`== main thread, functions alone\n${list(started.main.self, top)}`);
console.log(`== main thread, our functions with all they call\n${list(ours(started.main.inclusive), top * 2)}`);
console.log('== workers, by job');
for (const [k, v] of sorted(merge(started.inWorkers, 'jobs'), top)) console.log(`${both(v, old?.jobs[k])} ms  ${k}`);
console.log(`== workers, functions with all they call\n${list(merge(started.inWorkers, 'inclusive'), top)}`);
const kinds = new Map();
for (const f of before) {
  const kind = f.path.startsWith('worlds/') ? (f.path.includes('/tiles/') ? 'tiles' : f.path) : `${f.path.split('/')[0]}/*${extname(f.path)}`, k = kinds.get(kind) ?? { size: 0, count: 0, from: Infinity, to: 0 };
  kinds.set(kind, { size: k.size + f.size, count: k.count + 1, from: Math.min(k.from, f.from), to: Math.max(k.to, f.to) });
}
const row = ([name, f]) => `${(f.size / 1e6).toFixed(2).padStart(7)} MB ${n(f.from)} ..${n(f.to)} ms  ${name}${f.count ? ` (${f.count})` : ''}`;
console.log(`== files before the menu, by kind\n${[...kinds].sort((a, b) => b[1].size - a[1].size).map(row).join('\n')}`);
console.log(`== the biggest\n${before.sort((a, b) => b.size - a.size).slice(0, top).map((f) => row([f.path, f])).join('\n')}`);

// --- moving about: on foot, by car and by helicopter
/** Records `move` and says what stopped the pictures meanwhile. */
async function journey(name, metres, move) {
  const moved = await record(async () => {
    const first = await tab.evaluate(() => ((window.__shaders.length = 0), window.owi.time.frame)), t = performance.now();
    if (o.heap) await cdp.send('HeapProfiler.startSampling', { samplingInterval: 65536, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    const { way, jumps } = await move(metres), heap = o.heap && readHeap((await cdp.send('HeapProfiler.stopSampling')).profile, dist);
    return { way, jumps, heap, seconds: (performance.now() - t) / 1000, frames: (await tab.evaluate(() => window.owi.time.frame)) - first };
  }, true);
  const { way, frames, jumps, seconds } = moved.note, { tasks } = moved.main, by = new Map(), { real } = moved.main, over = (ms) => real.filter((t) => t.ms > ms).length;
  const usual = real.map((t) => t.ms).sort((a, b) => a - b)[real.length >> 1] ?? 0;
  for (const t of tasks) for (const [who, ms] of t.who) {
    const b = by.get(who) ?? { count: 0, ms: 0, worst: 0 };
    by.set(who, { count: b.count + (ms > 4 ? 1 : 0), ms: b.ms + ms, worst: Math.max(b.worst, ms) });
  }
  console.log(`\n== the ${name}: ${way.toFixed(0)} m in ${seconds.toFixed(0)} s${jumps ? `, ${jumps} times stuck` : ''}, ${frames} frames, ${(moved.main.total / frames).toFixed(1)} ms of our code per frame, real processor time of the main thread ${(moved.cpu.main / frames).toFixed(1)} ms`);
  console.log(`tasks of the main thread by real processor time: over 16 ms: ${over(16)}, over 25 ms: ${over(25)}, over 50 ms: ${over(50)}; usual ${usual.toFixed(1)} ms, twice that and more: ${over(usual * 2)}`);
  console.log('module: tasks it kept busy for more than 4 ms, longest stretch in one task, time in all long tasks');
  for (const [who, b] of [...by].sort((a, b) => b[1].ms - a[1].ms).slice(0, top)) console.log(`${who.padEnd(24)} ${String(b.count).padStart(4)} x ${n(b.worst)} ms ${n(b.ms)} ms`);
  console.log('the longest tasks');
  for (const t of real.sort((a, b) => b.ms - a.ms).slice(0, top)) {
    const what = new Map();
    for (const p of t.parts) for (const [k, ms] of p.what) what.set(k, (what.get(k) ?? 0) + ms * t.share);
    console.log(`${n(t.ms, 5)} ms at ${(t.at / 1000).toFixed(1)} s  ${sorted(what, 5).map(([k, ms]) => `${k.replace('src/modules/', '')} ${ms.toFixed(0)}`).join(' | ')}`);
  }
  const shaders = await tab.evaluate(() => window.__shaders);
  console.log(`shader programs written: ${shaders.length}, ${n(shaders.reduce((sum, x) => sum + x.ms, 0))} ms`);
  for (const { ms, at, what } of shaders.sort((a, b) => b.ms - a.ms).slice(0, top)) console.log(`${n(ms, 5)} ms at ${(at / 1000).toFixed(1)} s  ${what}`);
  const posts = Object.entries(await tab.evaluate(() => window.__posts)).sort((a, b) => b[1].ms - a[1].ms).slice(0, 8);
  console.log(`messages to workers since the menu: ${posts.map(([k, p]) => `${k} ${p.count} x, ${p.ms.toFixed(0)} ms, worst ${p.worst.toFixed(0)}`).join(' | ')}`);
  if (moved.note.heap) for (const [what, map] of [['functions alone', moved.note.heap.self], ['asked for by', moved.note.heap.asked]]) {
    console.log(`memory per picture, ${what}\n${sorted(map, top).map(([k, mb]) => `${((mb * 1000) / frames).toFixed(1).padStart(7)} KB  ${k}`).join('\n')}`);
  }
  console.log(`main thread, who asked for it\n${list(moved.main.asked, top)}`);
  console.log(`our functions with all they call\n${list(ours(moved.main.inclusive), top)}`);
  result[name] = { way, frames, perFrame: moved.main.total / frames, cpu: moved.cpu.main / frames, over16: over(16), over25: over(25), over50: over(50), usual, twice: over(usual * 2), shaders: shaders.length, modules: Object.fromEntries([...by]) };
}

if ((o.walk || o.drive || o.fly) && started.note) {
  await tab.evaluate(watchShaders);
  await journey('beginning', 0, async () => {
    await tab.getByText('Yeni oyun').first().click({ timeout: 20000 });
    await until(() => !window.owi.services.get('menus').current && !window.owi.services.tryGet('loading')?.visible, 60);
    await answerQuestions(tab, sleep);
    // The first ten seconds belong to the arrival.
    await sleep(8000);
    return { way: 0, jumps: 0 };
  });
  if (o.walk) await journey('walk', Number(o.walk), async (metres) => {
    await tab.evaluate(followTrack, o.line);
    await tab.keyboard.down('ShiftLeft');
    await tab.keyboard.down('KeyW');
    let way = 0, jumps = 0;
    while (way < metres && performance.now() < deadline) {
      await sleep(1000);
      ({ way, jumps } = await tab.evaluate(() => window.__walk));
    }
    await tab.keyboard.up('KeyW');
    await tab.keyboard.up('ShiftLeft');
    await tab.evaluate(() => window.__walk.end());
    return { way, jumps };
  });
  if (o.drive) await journey('drive', Number(o.drive), (metres) => tab.evaluate(travel, { id: 'taxi', from: [41.0668, 29.0075], to: [41.0430, 29.0075], kmh: 80, height: 0, metres, seconds: (deadline - performance.now()) / 1000 }));
  if (o.fly) await journey('flight', Number(o.fly), (metres) => tab.evaluate(travel, { id: 'helicopter-news', from: [41.0430, 29.0075], to: [41.0260, 28.9740], kmh: 200, height: 90, metres, seconds: (deadline - performance.now()) / 1000 }));
}
if (o.json) writeFileSync(resolve(process.cwd(), o.json), JSON.stringify(result, null, 1));
for (const [text, count] of errors) console.log(`ERROR ${count} x ${text}`);
await browser.close().catch(() => {});
release();
server.close();
process.exit(started.note ? 0 : 1);
