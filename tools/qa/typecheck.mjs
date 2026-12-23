#!/usr/bin/env node
/**
 * Type errors of the whole project, or only of the given paths: `npm run -s typecheck -- src/modules/engine/sky`.
 *
 * Many people check the same tree at the same time, so runs are shared: one compiler at a time, and its result serves
 * everybody whose files have not changed since it started.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ROOT } from '../lib/dev-server.mjs';

const prefixes = process.argv.slice(2).map((p) => p.replace(/^\.\//, '').replace(/\/$/, ''));
const STATE = join(tmpdir(), 'owi-typecheck');
const RESULT = join(STATE, 'result.json');
const LOCK = join(STATE, 'running');
mkdirSync(STATE, { recursive: true });

/** Latest change below a path; deleted files show through the time of their folder. */
function newest(path) {
  let s;
  try {
    s = statSync(join(ROOT, path));
  } catch {
    return 0;
  }
  if (!s.isDirectory()) return s.mtimeMs;
  return readdirSync(join(ROOT, path)).reduce((t, name) => (name === 'node_modules' || name.startsWith('.') ? t : Math.max(t, newest(`${path}/${name}`))), s.mtimeMs);
}

const read = () => {
  try {
    return JSON.parse(readFileSync(RESULT, 'utf8'));
  } catch {
    return { started: 0, text: '' };
  }
};

function compile() {
  const started = Date.now();
  const r = spawnSync(process.execPath, [join(ROOT, 'node_modules/typescript/bin/tsc'), '--noEmit', '--pretty', 'false'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1 << 28 });
  const result = { started, text: `${r.stdout}${r.stderr}` };
  writeFileSync(`${RESULT}.${process.pid}`, JSON.stringify(result));
  renameSync(`${RESULT}.${process.pid}`, RESULT);
  return result;
}

const changed = Math.max(...(prefixes.length ? [...prefixes, 'src/contracts'] : ['src', 'dev', 'tools']).map(newest));
let result = read();
while (result.started <= changed) {
  let mine = false;
  try {
    mkdirSync(LOCK);
    mine = true;
  } catch {
    try {
      if (Date.now() - statSync(LOCK).mtimeMs > 120000) rmSync(LOCK, { recursive: true, force: true });
    } catch { /* finished in the meantime */ }
  }
  if (mine) {
    try {
      // Somebody may have finished a fresh run between the look at the result and the lock.
      result = read();
      if (result.started <= changed) result = compile();
    } finally {
      rmSync(LOCK, { recursive: true, force: true });
    }
  } else {
    await new Promise((r) => setTimeout(r, 250));
    result = read();
  }
}

const blocks = [];
for (const line of result.text.split('\n')) {
  if (/^\S.*error TS\d+/.test(line)) blocks.push([line]);
  else if (blocks.length && line.trim() && blocks.at(-1).length < 4) blocks.at(-1).push(line.slice(0, 300));
}
const mine = prefixes.length ? blocks.filter((b) => prefixes.some((p) => b[0].startsWith(p))) : blocks;
console.log(mine.slice(0, 40).map((b) => b.join('\n').slice(0, 900)).join('\n'));
console.log(`${mine.length} type errors${prefixes.length ? ` in ${prefixes.join(', ')}; ${blocks.length} in the whole project` : ''}`);
process.exit(mine.length ? 1 : 0);
