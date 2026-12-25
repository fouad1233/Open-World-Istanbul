/**
 * Long runs without long silence.
 *
 * The work runs in a process of its own. The command that started it shows the output and stops waiting after four minutes
 * with a line that says how to look again; the work goes on and keeps its place in the queue.
 * Reason: for an agent a single command of more than five minutes is about ten times as expensive as two short ones.
 */
import { spawn } from 'node:child_process';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';

const JOBS = join(tmpdir(), 'owi-jobs');
const PATIENCE = Number(process.env.OWI_PATIENCE ?? 230) * 1000;
/** Not an error, not done either: keeps `shot && next` from going on without a picture. */
const NOT_YET = 75;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function start(script, args) {
  mkdirSync(JOBS, { recursive: true });
  for (const old of readdirSync(JOBS)) if (Date.now() - statSync(join(JOBS, old)).mtimeMs > 86400000) rmSync(join(JOBS, old), { force: true });
  const id = `${basename(script, '.mjs')}-${process.pid}`, log = openSync(join(JOBS, `${id}.log`), 'w');
  rmSync(join(JOBS, `${id}.code`), { force: true });
  const child = spawn(process.execPath, [script, ...args], { detached: true, stdio: ['ignore', log, log], env: { ...process.env, OWI_JOB: id } });
  child.unref();
  closeSync(log);
  writeFileSync(join(JOBS, `${id}.pid`), String(child.pid));
  return id;
}

async function watch(id, command) {
  const file = (end) => join(JOBS, `${id}.${end}`);
  if (!existsSync(file('log'))) throw new Error(`No run with the name ${id}`);
  const pid = Number(readFileSync(file('pid'), 'utf8')), since = Date.now(), log = openSync(file('log'), 'r'), chunk = Buffer.alloc(65536);
  const show = () => {
    for (let n; (n = readSync(log, chunk, 0, chunk.length, null)) > 0;) process.stdout.write(chunk.subarray(0, n));
  };
  for (;;) {
    show();
    const over = existsSync(file('code'));
    if (over || !alive(pid)) {
      show();
      if (!over) console.error(`${id} ended without a result; out of memory?`);
      return over ? Number(readFileSync(file('code'), 'utf8')) : 1;
    }
    if (Date.now() - since > PATIENCE) {
      console.log(`NOT READY after ${Math.round(PATIENCE / 1000)} s, the work goes on. Do something else meanwhile, then: ${command} --wait ${id}`);
      return NOT_YET;
    }
    await sleep(250);
  }
}

/** Call first in a tool. Returns in the process that does the work; the process that waits ends in here. */
export async function patiently(script, args, command) {
  const id = process.env.OWI_JOB;
  if (id) {
    process.on('exit', (code) => writeFileSync(join(JOBS, `${id}.code`), String(code)));
    return;
  }
  const at = args.indexOf('--wait');
  process.exit(await watch(at >= 0 ? args[at + 1] : start(script, args), command));
}
