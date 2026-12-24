/** Finds the running Vite server or starts one that outlives this process, so parallel tools share it. */
import { spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync, readFileSync, readdirSync, rmSync, statSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PORT = Number(process.env.OWI_PORT ?? 5173);
const STATE = join(tmpdir(), `owi-${PORT}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function alive(url) {
  try {
    const r = await fetch(`${url}/package.json`, { signal: AbortSignal.timeout(4000) });
    return r.ok && (await r.json()).name === 'open-world-istanbul';
  } catch {
    return false;
  }
}

export async function devServer() {
  const url = `http://127.0.0.1:${PORT}`;
  if (await alive(url)) return url;
  mkdirSync(STATE, { recursive: true });
  const lock = join(STATE, 'starting');
  let mine = false;
  try {
    mkdirSync(lock);
    mine = true;
  } catch {
    try {
      if (Date.now() - statSync(lock).mtimeMs > 40000) rmSync(lock, { recursive: true, force: true });
    } catch { /* another process removed it */ }
  }
  if (mine) {
    const log = openSync(join(STATE, 'vite.log'), 'a');
    spawn(process.execPath, [join(ROOT, 'node_modules/vite/bin/vite.js'), '--port', String(PORT), '--host', '127.0.0.1'], {
      cwd: ROOT, detached: true, stdio: ['ignore', log, log], env: { ...process.env, OWI_NO_HMR: '1' },
    }).unref();
    closeSync(log);
  }
  try {
    for (let i = 0; i < 120; i++) {
      if (await alive(url)) return url;
      await sleep(250);
    }
  } finally {
    if (mine) rmSync(lock, { recursive: true, force: true });
  }
  throw new Error(`The dev server did not start; see ${join(STATE, 'vite.log')}`);
}

/** A page with the whole city takes 2 to 3 GB, because the graphics memory of a software renderer is ordinary memory. */
const ROOM_FOR_A_PAGE = 3.5 * 1024 * 1024;

function freeKilobytes() {
  try {
    return Number(/MemAvailable:\s+(\d+)/.exec(readFileSync('/proc/meminfo', 'utf8'))?.[1] ?? Infinity);
  } catch {
    return Infinity;
  }
}

/**
 * Machine-wide limit on simultaneous browsers, first come first served, only while memory is left. Returns a release function.
 * `light` pages (one model) take seconds, `heavy` ones (the game) minutes, so each kind has its own queue and its own slots.
 */
export async function browserSlot(kind = 'heavy', limit = Number(process.env.OWI_BROWSERS ?? 3)) {
  const queue = join(STATE, `queue-${kind}`);
  mkdirSync(queue, { recursive: true });
  const ticket = `${Date.now()}-${process.pid}`, mine = join(queue, ticket);
  writeFileSync(mine, '');
  const age = (path) => {
    try {
      return Date.now() - statSync(path).mtimeMs;
    } catch {
      return Infinity;
    }
  };
  const touch = (path) => {
    try {
      utimesSync(path, new Date(), new Date());
    } catch { /* cleaned up by somebody else */ }
  };
  const started = Date.now();
  try {
    for (;;) {
      touch(mine);
      // Tickets of processes that died stop being touched and no longer count; after an hour they are cleared away.
      const ahead = readdirSync(queue).filter((name) => {
        if (name === ticket) return false;
        const idle = age(join(queue, name));
        if (idle > 3600000 && idle < Infinity) rmSync(join(queue, name), { force: true });
        return name < ticket && idle < 15000;
      }).length;
      const taken = readdirSync(STATE).filter((name) => name.startsWith('slot-')), others = taken.length;
      // Strictly in turn: with one place free only the first in the line may take it. Places of dead processes count as free.
      const free = limit - taken.filter((name) => name.startsWith(`slot-${kind}-`) && age(join(STATE, name)) < 60000).length;
      const room = kind === 'light' ? ROOM_FOR_A_PAGE / 2 : ROOM_FOR_A_PAGE;
      for (let i = 0; i < limit && ahead < free && (others === 0 || freeKilobytes() > room); i++) {
        const dir = join(STATE, `slot-${kind}-${i}`);
        try {
          mkdirSync(dir);
          const beat = setInterval(() => touch(dir), 5000);
          beat.unref();
          return () => {
            clearInterval(beat);
            rmSync(dir, { recursive: true, force: true });
          };
        } catch {
          if (age(dir) > 60000 && age(dir) < Infinity) rmSync(dir, { recursive: true, force: true });
        }
      }
      if (Date.now() - started > 3600000) throw new Error('No free browser slot after an hour');
      await sleep(300 + Math.random() * 300);
    }
  } finally {
    rmSync(mine, { force: true });
  }
}
