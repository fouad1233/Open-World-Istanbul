#!/usr/bin/env node
/**
 * Where does the time of the start go, and what makes the picture stutter afterwards?
 *
 *   npm run -s profile                                  build, open, wait for the start menu
 *   npm run -s profile -- --walk 300                    then walk 300 m along Istiklal Street with real keys
 *   npm run -s profile -- --dist /tmp/x                 keep the build there; an existing one is used again (--build makes a new one)
 *   npm run -s profile -- --json before.json            save the numbers; --against before.json prints both
 *   npm run -s profile -- --dist /tmp/new --versus /tmp/old --rounds 2     two builds in turn, the only fair comparison on a shared machine
 *   npm run -s profile -- --triangles [--presets low,high] [--places taksim,levent] [--json f] [--against f]     what is drawn, by pass and module
 *   npm run -s profile -- --mbit 50 --ping 30           a slower line, shared by all files
 *
 * The graphics card is left out: WebGPU calls that draw, upload or compile do nothing (`--card` lets the software card work).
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
import { browserSlot, ROOT } from '../lib/dev-server.mjs';
import { patiently } from '../lib/patience.mjs';
import { readProfile, sorted, waiting } from './profile-read.mjs';

await patiently(fileURLToPath(import.meta.url), process.argv.slice(2), 'npm run -s profile --');

const { values: o } = parseArgs({
  options: {
    dist: { type: 'string', default: join(tmpdir(), 'owi-profile-dist') }, build: { type: 'boolean' }, walk: { type: 'string' }, json: { type: 'string' }, against: { type: 'string' },
    quality: { type: 'string', default: 'high' }, query: { type: 'string', default: '' }, mbit: { type: 'string' }, ping: { type: 'string', default: '0' }, card: { type: 'boolean' },
    versus: { type: 'string' }, rounds: { type: 'string', default: '2' }, top: { type: 'string', default: '25' }, limit: { type: 'string', default: '200' },
    line: { type: 'string', default: 't2' }, triangles: { type: 'boolean' }, presets: { type: 'string', default: 'low,medium,high' }, places: { type: 'string' },
  },
});
const dist = resolve(process.cwd(), o.dist), top = Number(o.top), sleep = (ms) => new Promise((r) => setTimeout(r, ms));

if (o.build || !existsSync(join(dist, 'index.html'))) {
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
const release = await browserSlot('heavy'), browser = await launchBrowser(playwright), deadline = performance.now() + Number(o.limit) * 1000;
if (o.triangles) {
  const { triangles, PLACES } = await import('./profile-triangles.mjs'), file = (name) => name && resolve(process.cwd(), name);
  try {
    await triangles({ browser, base, prepare, levels: o.presets.split(','), places: o.places?.split(',') ?? Object.keys(PLACES), json: file(o.json), against: file(o.against), query: o.query });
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
  await tab.addInitScript(prepare, o.card);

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
  async function record(work) {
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
  return { context, tab, record, until, started, marks, reports, asked, before, result };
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
const { tab, record, until, started, marks, reports, asked, before } = visits.at(-1), result = { ...mean(visits.map((v) => ({ ...v.result, list: 0 }))), list: visits.at(-1).result.list };

const n = (value, width = 7) => (Number.isFinite(value) ? value.toFixed(0) : '-').padStart(width);
const ours = (map) => [...map].filter(([k]) => / src\//.test(k));
const list = (map, count) => sorted(map, count).map(([k, v]) => `${n(v)} ms  ${k}`).join('\n');
const old = o.versus ? mean(others.map((v) => ({ ...v.result, list: 0 }))) : o.against && JSON.parse(readFileSync(resolve(process.cwd(), o.against), 'utf8'));
const both = (value, was, width = 8) => (old ? `${n(was ?? NaN, width)} ->` : '') + n(value, width);
if (!started.note) console.log('NO START MENU within the time.');
console.log(`== the start, quality ${o.quality}, ${o.card ? 'software graphics card' : 'without a graphics card'}${old ? ', before -> now' : ''}`);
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

// --- the walk
if (o.walk && started.note) {
  const walked = await record(async () => {
    await tab.getByText('Yeni oyun').first().click({ timeout: 20000 });
    await until(() => !window.owi.services.get('menus').current && !window.owi.services.tryGet('loading')?.visible, 60);
    await tab.evaluate(async (line) => {
      const s = window.owi.services;
      // Every shader program that is written now should have been written behind the loading screen (`render.precompile`).
      const nodes = s.get('render').renderer._nodes, build = nodes._createNodeBuilder, shaders = (window.__shaders = []), since = performance.now();
      nodes._createNodeBuilder = function (thing, material) {
        const builder = build.call(this, thing, material), write = builder.build;
        builder.build = function (...rest) {
          const t = performance.now(), path = [];
          for (let o = thing.object; o; o = o.parent) if (o.name) path.push(o.name);
          try {
            return write.apply(this, rest);
          } finally {
            shaders.push({ ms: performance.now() - t, at: t - since, what: `${path.slice(0, 3).join(' < ') || '?'}  [${material.name || material.type}]${thing.scene?.overrideMaterial || /shadow/i.test(thing.passId ?? '') ? ' shadow' : ''}` });
          }
        };
        return builder;
      };
      const player = s.get('player'), camera = s.get('camera'), rails = s.get('rails'), end = rails.ways.get(line).length;
      const d = (at) => Math.hypot(rails.sample(line, at).x - player.position.x, rails.sample(line, at).z - player.position.z), sign = d(0) < d(end) ? 1 : -1;
      // Two and a half metres beside the track, out of the way of the tram.
      const place = (way) => {
        const p = rails.sample(line, sign > 0 ? way : end - way);
        return { x: p.x + Math.cos(p.yaw) * 2.5, z: p.z - Math.sin(p.yaw) * 2.5 };
      };
      await player.teleport(place(60));
      const w = (window.__walk = { way: 0, jumps: 0 });
      let x = player.position.x, z = player.position.z, stuck = 0, along = 60;
      setInterval(() => {
        const p = player.position, step = Math.hypot(p.x - x, p.z - z);
        if (step < 6) w.way += step;
        [x, z] = [p.x, p.z];
        while (Math.hypot(place(along).x - x, place(along).z - z) < 8) along += 2;
        const goal = place(along);
        stuck = step < 0.1 && !window.owi.time.paused ? stuck + 1 : 0;
        if (stuck > 25) {
          // Something stands in the way that a person would walk around.
          stuck = 0;
          w.jumps++;
          void player.teleport(place(along + 4));
        }
        camera.lookTo?.(Math.atan2(-(goal.x - x), -(goal.z - z)) + (stuck > 8 ? 0.9 : 0));
      }, 200);
    }, o.line);
    await tab.keyboard.down('ShiftLeft');
    await tab.keyboard.down('KeyW');
    let way = 0, frame = 0;
    const first = await tab.evaluate(() => window.owi.time.frame);
    while (way < Number(o.walk) && performance.now() < deadline) {
      await sleep(1000);
      ({ way, frame } = await tab.evaluate(() => ({ way: window.__walk.way, frame: window.owi.time.frame })));
    }
    await tab.keyboard.up('KeyW');
    await tab.keyboard.up('ShiftLeft');
    return { way, frames: frame - first, jumps: await tab.evaluate(() => window.__walk.jumps) };
  });
  const { way, frames, jumps } = walked.note, { tasks } = walked.main, by = new Map();
  for (const t of tasks) for (const [who, ms] of t.who) {
    const b = by.get(who) ?? { count: 0, ms: 0, worst: 0 };
    by.set(who, { count: b.count + (ms > 4 ? 1 : 0), ms: b.ms + ms, worst: Math.max(b.worst, ms) });
  }
  console.log(`== the walk: ${way.toFixed(0)} m${jumps ? `, ${jumps} times stuck` : ''}, ${frames} frames, ${(walked.main.total / frames).toFixed(1)} ms of our code per frame, real processor time of the main thread ${(walked.cpu.main / frames).toFixed(1)} ms; ${tasks.length} tasks over 8 ms`);
  console.log('module: tasks it kept busy for more than 4 ms, longest stretch in one task, time in all long tasks');
  for (const [who, b] of [...by].sort((a, b) => b[1].ms - a[1].ms).slice(0, top)) console.log(`${who.padEnd(24)} ${String(b.count).padStart(4)} x ${n(b.worst)} ms ${n(b.ms)} ms`);
  console.log('the longest tasks');
  for (const t of tasks.sort((a, b) => b.ms - a.ms).slice(0, top)) console.log(`${n(t.ms, 5)} ms at ${(t.at / 1000).toFixed(1)} s  ${sorted(t.what, 4).map(([k, ms]) => `${k} ${ms.toFixed(0)}`).join(' | ')}`);
  const shaders = await tab.evaluate(() => window.__shaders);
  console.log(`== shader programs written during the walk: ${shaders.length}, ${n(shaders.reduce((sum, x) => sum + x.ms, 0))} ms`);
  for (const { ms, at, what } of shaders.sort((a, b) => b.ms - a.ms).slice(0, top)) console.log(`${n(ms, 5)} ms at ${(at / 1000).toFixed(1)} s  ${what}`);
  console.log(`main thread, who asked for it\n${list(walked.main.asked, top)}`);
  console.log(`our functions with all they call\n${list(ours(walked.main.inclusive), top * 2)}`);
  result.walk = { way, frames, perFrame: walked.main.total / frames, cpu: walked.cpu.main / frames, long: tasks.length, modules: Object.fromEntries([...by]) };
}
if (o.json) writeFileSync(resolve(process.cwd(), o.json), JSON.stringify(result, null, 1));
for (const [text, count] of errors) console.log(`ERROR ${count} x ${text}`);
await browser.close().catch(() => {});
release();
server.close();
process.exit(started.note ? 0 : 1);
