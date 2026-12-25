/** Opens the database and keeps it equal to the files. One process rebuilds, everybody else keeps reading the last complete state. */
import { createHash } from 'node:crypto';
import { closeSync, mkdirSync, openSync, readFileSync, rmSync, statSync, writeSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { DB_FILE, LOCK_FILE, ROOT } from './paths.mjs';
import { COMMON, TABLES, tableNames } from './schema.mjs';
import * as code from './index/code.mjs';
import * as content from './index/content.mjs';
import * as world from './index/world.mjs';

/** Small ones first, so that questions about code never wait for the map. */
const DOMAINS = { code, content, world };
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const sha = (parts) => {
  const h = createHash('sha1');
  for (const p of parts) h.update(p);
  return h.digest('hex');
};

export function openDb(options = {}) {
  mkdirSync(dirname(DB_FILE), { recursive: true });
  const db = new DatabaseSync(DB_FILE, { enableForeignKeyConstraints: false, timeout: 20000, ...options });
  db.exec('PRAGMA temp_store = MEMORY; PRAGMA mmap_size = 268435456;');
  return db;
}

/** Changes when the code or the tables of a domain change: it is then built again. */
const versionOf = (name) => sha([COMMON, TABLES[name], ...['geo', 'index/things', `index/${name}`, ...(name === 'code' ? ['index/scan'] : [])].map((f) => readFileSync(join(ROOT, `tools/atlas/${f}.mjs`)))]);

const stampOf = (files) => sha(files.map((f) => {
  const s = statSync(join(ROOT, f), { throwIfNoEntry: false });
  return `${f}:${s?.size}:${s?.mtimeMs}\n`;
}));

/** Sources that differ from the database: `null` = never built with this code. */
function changes(db, name) {
  const wanted = versionOf(name);
  const units = DOMAINS[name].units();
  const has = db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'meta'").get();
  if (!has || db.prepare('SELECT value FROM meta WHERE key = ?').get(`version:${name}`)?.value !== wanted) return { full: true, units: units.map((u) => ({ ...u, stamp: stampOf(u.files) })), gone: [] };
  const known = new Map(db.prepare('SELECT key, stamp, error FROM source WHERE domain = ?').all(name).map((r) => [r.key, r]));
  const changed = [];
  for (const u of units) {
    const old = known.get(u.key), stamp = stampOf(u.files);
    known.delete(u.key);
    // A pack that could not be loaded may have failed because of a neighbour: try again every time.
    if (!old || old.stamp !== stamp || old.error) changed.push({ ...u, stamp });
  }
  return { full: false, units: changed, gone: [...known.keys()] };
}

const idle = (c) => !c.full && !c.units.length && !c.gone.length;

/** Holder of the lock file, or null when nobody (alive) has it. */
function lockHolder() {
  try {
    const pid = Number(readFileSync(LOCK_FILE, 'utf8'));
    if (!pid) return Date.now() - statSync(LOCK_FILE).mtimeMs < 5000 ? 'starting' : null;
    process.kill(pid, 0);
    return pid;
  } catch (e) {
    return e.code === 'EPERM' ? 'other' : null;
  }
}

function takeLock() {
  for (let i = 0; i < 2; i++) {
    try {
      const fd = openSync(LOCK_FILE, 'wx');
      writeSync(fd, String(process.pid));
      closeSync(fd);
      return true;
    } catch (e) {
      if (e.code !== 'EEXIST') throw e;
      if (lockHolder() !== null) return false;
      rmSync(LOCK_FILE, { force: true });
    }
  }
  return false;
}

async function build(db, name, todo, say) {
  const old = new Map(todo.full ? [] : db.prepare('SELECT key, hash, facts, error FROM source WHERE domain = ?').all(name).map((r) => [r.key, r]));
  let real = [];
  // Reading and importing happen before the transaction, writing inside it.
  for (const u of todo.units) {
    u.hash = sha(u.files.map((f) => {
      try {
        return readFileSync(join(ROOT, f));
      } catch {
        return '';
      }
    }));
    if (old.get(u.key)?.hash !== u.hash || old.get(u.key).error) real.push(u);
  }
  const t0 = process.cpuUsage().user;
  if (todo.full || real.length > 200) say(`atlas: indexing ${name} (${real.length} sources) ...`);
  await DOMAINS[name].extract?.(real, (key) => old.get(key)?.facts);
  // Still broken in the same way: nothing new to write.
  real = real.filter((u) => !(u.error && old.get(u.key)?.error === u.error && old.get(u.key).hash === u.hash));
  if (!todo.full && !real.length && !todo.gone.length && todo.units.every((u) => old.get(u.key)?.error)) return;
  db.exec('BEGIN IMMEDIATE');
  try {
    db.exec(COMMON);
    if (todo.full) {
      for (const t of tableNames(name)) db.exec(`DROP TABLE IF EXISTS ${t}`);
      db.exec(TABLES[name]);
      db.prepare('DELETE FROM source WHERE domain = ?').run(name);
    }
    const put = db.prepare('INSERT OR REPLACE INTO source (key, domain, stamp, hash, facts, error) VALUES (?, ?, ?, ?, ?, ?)');
    const stamp = db.prepare('UPDATE source SET stamp = ? WHERE key = ?');
    for (const u of todo.units) {
      if (real.includes(u)) put.run(u.key, name, u.stamp, u.hash, u.facts ?? null, u.error ?? null);
      else stamp.run(u.stamp, u.key);
    }
    for (const key of todo.gone) db.prepare('DELETE FROM source WHERE key = ?').run(key);
    if (real.length || todo.gone.length || todo.full) await DOMAINS[name].write(db, { full: todo.full, units: real, gone: todo.gone });
    const meta = db.prepare('INSERT OR REPLACE INTO meta VALUES (?, ?)');
    meta.run(`version:${name}`, versionOf(name));
    meta.run(`built:${name}`, new Date().toISOString());
    db.exec('COMMIT');
  } catch (e) {
    db.exec('ROLLBACK');
    throw e;
  }
  if (todo.full || real.length > 200) say(`atlas: ${name} ready, ${((process.cpuUsage().user - t0) / 1e6).toFixed(1)} s of CPU`);
}

/** A connection whose answers about `domains` are up to date, or as fresh as they can be while somebody else rebuilds. */
export async function freshDb(domains, { force = false, say = (m) => console.error(m) } = {}) {
  const db = openDb(), names = Object.keys(DOMAINS).filter((d) => domains.includes(d));
  for (let waited = 0; ; waited++) {
    const todo = new Map(names.map((n) => [n, changes(db, n)]).filter(([, c]) => force || !idle(c)));
    if (!todo.size) return db;
    if (takeLock()) {
      try {
        if (db.prepare('PRAGMA journal_mode').get().journal_mode !== 'wal') db.exec('PRAGMA journal_mode = WAL');
        db.exec('PRAGMA synchronous = OFF; PRAGMA cache_size = -200000;');
        // Somebody may have finished the same work between the look and the lock.
        for (const n of todo.keys()) {
          const c = changes(db, n);
          if (force) c.full = true, (c.units = DOMAINS[n].units().map((u) => ({ ...u, stamp: stampOf(u.files) })));
          if (!idle(c)) await build(db, n, c, say);
        }
        db.exec('PRAGMA wal_checkpoint(PASSIVE)');
      } finally {
        rmSync(LOCK_FILE, { force: true });
      }
      return db;
    }
    if (![...todo.values()].some((c) => c.full)) {
      say(`(${[...todo.keys()].join(', ')}: being updated by process ${lockHolder()}, this answer is from the state before)`);
      return db;
    }
    if (!waited) say(`atlas: process ${lockHolder()} is building the database, waiting ...`);
    if (waited > 6000) throw new Error('the database was not ready after 20 minutes; delete build/atlas.lock if nobody is building');
    await sleep(200);
  }
}
