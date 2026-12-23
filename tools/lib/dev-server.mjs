/** Finds the running Vite server or starts one that outlives this process, so parallel tools share it. */
import { spawn } from 'node:child_process';
import { closeSync, mkdirSync, openSync, rmSync, statSync, utimesSync } from 'node:fs';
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

/** Machine-wide limit on simultaneous browsers. Returns a release function. */
export async function browserSlot(limit = Number(process.env.OWI_BROWSERS ?? 3)) {
  mkdirSync(STATE, { recursive: true });
  const started = Date.now();
  for (;;) {
    for (let i = 0; i < limit; i++) {
      const dir = join(STATE, `slot-${i}`);
      try {
        mkdirSync(dir);
        const beat = setInterval(() => {
          try {
            utimesSync(dir, new Date(), new Date());
          } catch { /* slot was removed */ }
        }, 5000);
        beat.unref();
        return () => {
          clearInterval(beat);
          rmSync(dir, { recursive: true, force: true });
        };
      } catch {
        try {
          if (Date.now() - statSync(dir).mtimeMs > 150000) rmSync(dir, { recursive: true, force: true });
        } catch { /* freed in the meantime */ }
      }
    }
    if (Date.now() - started > 240000) throw new Error('No free browser slot after 4 minutes');
    await sleep(300 + Math.random() * 300);
  }
}
