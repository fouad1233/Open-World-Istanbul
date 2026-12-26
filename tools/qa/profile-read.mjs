/** Reads V8 processor profiles of a build with source maps: who needed the time, on the main thread and in the workers. */
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';

const DIGITS = new Map([...'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'].map((c, i) => [c, i]));

/** Source file and line of the first piece of code in each line of a chunk. */
function linesOf(map) {
  const names = map.sources.map((s) => s.replace(/^.*?\/(src|node_modules|worlds)\//, '$1/'));
  let source = 0, line = 0;
  return map.mappings.split(';').map((row) => {
    let first;
    for (const segment of row.split(',')) {
      const numbers = [];
      for (let i = 0, value = 0, shift = 0; i < segment.length; i++) {
        const digit = DIGITS.get(segment[i]);
        value += (digit & 31) << shift;
        if (digit & 32) shift += 5;
        else {
          numbers.push(value & 1 ? -(value >> 1) : value >> 1);
          value = shift = 0;
        }
      }
      if (numbers.length < 4) continue;
      source += numbers[1];
      line += numbers[2];
      first ??= { file: names[source], line: line + 1 };
    }
    return first;
  });
}

const maps = new Map();
/** Place in the source of a frame of a profile; chunks without a map keep their own name. */
function place(dist, { url, lineNumber }) {
  const chunk = basename(url.split('?')[0]);
  if (!chunk) return undefined;
  if (!maps.has(chunk)) {
    const file = join(dist, 'assets', `${chunk}.map`);
    maps.set(chunk, existsSync(file) ? linesOf(JSON.parse(readFileSync(file, 'utf8'))) : []);
  }
  const lines = maps.get(chunk);
  for (let i = lineNumber; i >= 0 && i > lineNumber - 6; i--) if (lines[i]) return lines[i];
  return { file: chunk, line: lineNumber + 1 };
}

/** Calls into WebGPU: here a program plays the graphics card, so they say nothing about a real one. */
const DRIVER = /^(writeBuffer|writeTexture|updateBinding|copy\w+To\w+|create(BindGroup|Buffer|Texture|View|Sampler|ShaderModule|\w*Pipeline)\w*|begin(Compute|Render)Pass|submit|finish|draw\w*|dispatch\w*|executeBundles|setBindGroup|setPipeline|set\w+Buffer|mapAsync|getMappedRange|unmap|requestDevice|requestAdapter|getCurrentTexture|configure)$/;
const REST = new Set(['(idle)', '(program)', '(root)']);

/** Module, content pack or library a source file belongs to. */
export function partOf(file) {
  const [, layer, a, b] = file.split('/');
  if (/^src\/modules\//.test(file)) return b;
  if (/^src\/content\//.test(file)) return `content/${a}`;
  if (/^src\//.test(file)) return `${layer}${a && layer === 'kit' ? `/${a}` : ''}`;
  return file.match(/node_modules\/((?:@[^/]+\/)?[^/]+)/)?.[1] ?? file;
}

const add = (map, key, ms) => map.set(key, (map.get(key) ?? 0) + ms);

/**
 * Sums of one thread in milliseconds, without idle time and without the graphics driver.
 * `asked`: the module nearest to the work in the call stack, so three.js counts for the module that called it.
 * `tasks`: stretches of work without a break that took longer than `long` ms.
 */
export function readProfile(profile, dist, { long = 8 } = {}) {
  const nodes = new Map();
  const visit = (parents) => {
    for (const n of profile.nodes) parents.set(n.id, n);
    const up = new Map();
    for (const n of profile.nodes) for (const c of n.children ?? []) up.set(c, n.id);
    const make = (id) => {
      const known = nodes.get(id);
      if (known) return known;
      const { callFrame: f } = parents.get(id), above = up.has(id) ? make(up.get(id)) : undefined;
      const at = f.url ? place(dist, f) : undefined, name = f.functionName || '(anonymous)';
      const own = at && /^src\/(modules|content)\//.test(at.file) ? at.file : undefined;
      const node = {
        name, at, above, key: at ? `${name} ${at.file}:${at.line}` : name,
        driver: (!at && DRIVER.test(name)) || name === 'updateBinding' || above?.driver, rest: REST.has(name), collector: name === '(garbage collector)',
        owner: own ?? above?.owner, job: above?.job ?? (at && /^src\/modules\/\w+\/\w[\w-]*\/jobs\/[^/]+\.ts$/.test(at.file) ? at.file : undefined),
        top: above && above.above ? above.top : undefined,
      };
      node.top ??= node;
      nodes.set(id, node);
      return node;
    };
    for (const id of parents.keys()) make(id);
  };
  visit(new Map());
  const self = new Map(), asked = new Map(), inclusive = new Map(), jobs = new Map(), tasks = [];
  let total = 0, driver = 0, task = null, now = profile.startTime;
  const close = () => {
    if (task && task.ms >= long) tasks.push(task);
    task = null;
  };
  const spent = new Map(), busy = [];
  profile.samples.forEach((id, i) => {
    const ms = Math.max(0, profile.timeDeltas[i + 1] ?? 0) / 1000, node = nodes.get(id);
    now += (profile.timeDeltas[i] ?? 0);
    if (node.name === '(idle)') return close();
    // Milliseconds on a clock that all threads of the page share.
    const from = now / 1000, last = busy.at(-1);
    if (last && from - last[1] < 1) last[1] = Math.max(last[1], from + ms);
    else busy.push([from, from + ms]);
    if (node.rest) return close();
    if (task && !node.collector && task.top !== node.top) close();
    if (!node.collector || task) task ??= { at: (now - profile.startTime) / 1000, ms: 0, driver: 0, top: node.top, who: new Map(), what: new Map() };
    if (node.driver) {
      driver += ms;
      if (task) task.driver += ms;
      return;
    }
    total += ms;
    spent.set(id, (spent.get(id) ?? 0) + ms);
    if (!task) return;
    task.ms += ms;
    add(task.who, node.collector ? '(garbage collector)' : node.owner ? partOf(node.owner) : node.at ? partOf(node.at.file) : node.name, ms);
    // The outermost functions of the module say best what it was about, but the queue of `jobs` only runs what others asked for.
    let inner = node;
    for (let n = node; n; n = n.above) if (n.at && /^src\/(modules|content)\/(?!engine\/jobs\/)/.test(n.at.file)) inner = n;
    add(task.what, inner.key, ms);
  });
  close();
  for (const [id, ms] of spent) {
    const node = nodes.get(id);
    add(self, node.key, ms);
    add(asked, node.owner ? partOf(node.owner) : node.at ? partOf(node.at.file) : node.name, ms);
    if (node.job) add(jobs, node.job.replace(/^src\/modules\/\w+\/(.+)\/jobs\/(.+)\.ts$/, '$1/$2'), ms);
    const seen = new Set();
    for (let n = node; n; n = n.above) if (n.at && !seen.has(n.key)) {
      seen.add(n.key);
      add(inclusive, n.key, ms);
    }
  }
  return { total, driver, self, asked, inclusive, jobs, tasks, busy, from: profile.startTime / 1000, to: profile.endTime / 1000 };
}

/** Megabytes that were asked for, thrown away again or not, by the function that asked and by the outermost function of the module. */
export function readHeap({ head }, dist) {
  const self = new Map(), asked = new Map();
  const visit = (node, owner) => {
    const { callFrame: f } = node, at = f.url ? place(dist, f) : undefined, key = at ? `${f.functionName || '(anonymous)'} ${at.file}:${at.line}` : f.functionName;
    const mine = owner ?? (at && /^src\/(modules|content)\//.test(at.file) ? key : undefined);
    if (node.selfSize) {
      add(self, key, node.selfSize / 1e6);
      add(asked, mine ?? '-', node.selfSize / 1e6);
    }
    for (const c of node.children) visit(c, mine);
  };
  visit(head);
  return { self, asked };
}

/** Milliseconds in which none of the threads did anything: waiting for files, timers and for each other. */
export function waiting(main, workers) {
  let free = 0, at = main.from;
  for (const [from, to] of [main, ...workers].flatMap((t) => t.busy).sort((a, b) => a[0] - b[0])) {
    if (from > at) free += Math.min(from, main.to) - at;
    at = Math.max(at, to);
    if (at >= main.to) return free;
  }
  return free + main.to - at;
}

export const sorted = (map, count = Infinity) => [...map].sort((a, b) => b[1] - a[1]).slice(0, count);
