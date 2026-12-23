/** Questions about the program: module, service, event, kit, prop, who. */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join as path, relative, resolve } from 'node:path';
import { ROOT } from '../paths.mjs';
import { search } from './find.mjs';
import { join, tally } from './out.mjs';
import { unitOf } from '../index/code.mjs';

const short = (p) => p.replace(/^src\/(modules|content|kit)\//, (all, a) => (a === 'kit' ? 'kit/' : ''));
const memberLine = (q) => `${q.signature}${q.doc ? `   // ${q.doc.length > 140 ? `${q.doc.slice(0, 139)}…` : q.doc}` : ''}`;
const like = (db, table, id) => db.prepare(`SELECT id FROM ${table} WHERE id LIKE ? ORDER BY id`).all(`%${id}%`).map((r) => r.id);
const missing = (db, table, id) => new Error(`no ${table} "${id}"; ${like(db, table, id).join(', ') || `all: ${db.prepare(`SELECT id FROM ${table} ORDER BY id`).all().map((r) => r.id).join(' ')}`}`);

/** Members of an interface from all its declarations (contracts are merged by `declare module`). */
const membersOf = (db, type) => db.prepare("SELECT m.*, s.path FROM symbol s JOIN member m ON m.symbol_id = s.id WHERE s.area = 'contracts' AND s.name = ? ORDER BY s.path LIKE '%/ext/%', m.id").all(type);

export function module(db, out, [id]) {
  if (!id) return out.rows('modules', db.prepare('SELECT * FROM module ORDER BY layer, id').all(), (q) => join(`${q.layer}/${q.id}`, q.summary.slice(0, 110)), { limit: Math.max(out.limit, 100) });
  const q = db.prepare('SELECT * FROM module WHERE id = ?').get(id);
  if (!q) throw missing(db, 'module', id);
  out.fact('module', q, join(q.id, q.layer, `${q.tr} / ${q.en}`, `order ${q.load_order}`, q.enabled ? null : 'SWITCHED OFF', q.folder));
  out.line(q.summary);
  const role = (r) => db.prepare('SELECT service_id AS s FROM module_service WHERE module_id = ? AND role = ?').all(id, r).map((x) => x.s), ev = (r) => db.prepare('SELECT event_id AS s FROM module_event WHERE module_id = ? AND role = ?').all(id, r).map((x) => x.s);
  for (const r of ['provides', 'requires', 'optional']) out.fact(r, role(r), role(r).length ? `${r}: ${role(r).join(', ')}` : null);
  for (const r of ['emits', 'listens']) out.fact(r, ev(r), ev(r).length ? `${r}: ${ev(r).join(', ')}` : null);
  const users = db.prepare("SELECT DISTINCT u.module_id AS m, u.role FROM module_service p JOIN module_service u ON u.service_id = p.service_id AND u.role <> 'provides' WHERE p.module_id = ? AND p.role = 'provides' AND u.module_id <> ? ORDER BY u.role DESC, m").all(id, id);
  out.fact('usedBy', users, users.length ? `used by: ${users.map((u) => `${u.m}${u.role === 'optional' ? '?' : ''}`).join(', ')}` : null);
  out.rows('jobs', db.prepare('SELECT * FROM job WHERE module_id = ?').all(id), (j) => join(j.id, j.doc?.slice(0, 120)), { title: 'jobs' });
  out.rows('files', db.prepare('SELECT path, lines FROM code_file WHERE unit = ? ORDER BY lines DESC').all(q.folder), (f) => `${f.path.slice(q.folder.length + 1)} ${f.lines}`, { title: 'files (lines)', limit: Math.min(out.limit, 12) });
  const ext = `src/contracts/ext/${id}.ts`;
  if (existsSync(path(ROOT, ext))) out.line(`contract: ${ext}`);
}

export function service(db, out, [id]) {
  if (!id) return out.rows('services', db.prepare("SELECT s.*, (SELECT group_concat(module_id) FROM module_service m WHERE m.service_id = s.id AND role = 'provides') AS provider FROM service s ORDER BY id").all(), (s) => join(s.id, s.type, s.provider ? `by ${s.provider}` : 'NOBODY PROVIDES IT', s.path), { limit: Math.max(out.limit, 100) });
  const s = db.prepare('SELECT * FROM service WHERE id = ?').get(id);
  if (!s) throw missing(db, 'service', id);
  const by = (r) => db.prepare('SELECT module_id AS m FROM module_service WHERE service_id = ? AND role = ? ORDER BY m').all(id, r).map((x) => x.m);
  out.fact('service', s, join(`services.get('${id}')`, s.type ?? 'not declared', s.path));
  out.fact('providers', by('provides'), `provided by: ${by('provides').join(', ') || 'nobody yet'}`);
  out.fact('users', { requires: by('requires'), optional: by('optional') }, `required by: ${by('requires').join(', ') || '-'} · optional for: ${by('optional').join(', ') || '-'}`);
  out.rows('members', membersOf(db, s.type ?? ''), memberLine, { title: `interface ${s.type}`, limit: Math.max(out.limit, 60) });
}

export function event(db, out, [id]) {
  if (!id) return out.rows('events', db.prepare('SELECT id, payload FROM event ORDER BY id').all(), (e) => `${e.id} ${e.payload ?? 'NOT DECLARED'}`, { limit: Math.max(out.limit, 200) });
  const e = db.prepare('SELECT * FROM event WHERE id = ?').get(id);
  if (!e) throw missing(db, 'event', id);
  out.fact('event', e, join(`'${e.id}': ${e.payload ?? 'not declared'}`, e.doc, e.path));
  const by = (r) => db.prepare('SELECT module_id AS m FROM module_event WHERE event_id = ? AND role = ? ORDER BY m').all(id, r).map((x) => x.m);
  out.fact('emits', by('emits'), `emitted by (manifests): ${by('emits').join(', ') || '-'}`);
  out.fact('listens', by('listens'), `heard by (manifests): ${by('listens').join(', ') || '-'}`);
  out.rows('code', db.prepare("SELECT path, line, verb FROM code_ref WHERE what = 'event' AND target = ? ORDER BY verb, path").all(id), (r) => `${r.verb} ${r.path}:${r.line}`, { title: 'in the code' });
}

const symbolLine = (s) => join(s.signature.replace(/^function /, ''), s.doc && (s.doc.length > 130 ? `${s.doc.slice(0, 129)}…` : s.doc));
const firstLine = (file) => (existsSync(path(ROOT, file)) ? readFileSync(path(ROOT, file), 'utf8').split('\n').slice(1).find((l) => /^[\p{L}*]/u.test(l) && !l.startsWith('```')) ?? '' : '').slice(0, 130);

export function kit(db, out, [name]) {
  if (!name) return out.rows('packages', db.prepare("SELECT package, count(*) AS n FROM symbol WHERE area = 'kit' AND kind IN ('function', 'const', 'class') GROUP BY package ORDER BY package").all(), (p) => `${p.package} ${p.n} · ${firstLine(`src/kit/${p.package}/README.md`)}`, { limit: Math.max(out.limit, 60) });
  const inside = db.prepare("SELECT * FROM symbol WHERE area = 'kit' AND package = ? AND kind IN ('function', 'const', 'class') ORDER BY path, line").all(name);
  const exact = db.prepare("SELECT * FROM symbol WHERE area IN ('kit', 'core', 'contracts') AND name = ? ORDER BY area = 'kit' DESC").all(name);
  if (inside.length && !exact.length) {
    out.line(`@kit/${name} · ${firstLine(`src/kit/${name}/README.md`)}`);
    let last = '';
    return out.rows('exports', inside, (s) => {
      const head = s.path === last ? '' : `${short(s.path)}:\n`;
      last = s.path;
      return `${head}  ${symbolLine(s)}`;
    }, { limit: out.limit === 20 ? 60 : out.limit });
  }
  if (!exact.length) {
    const hits = search(db, name, 'kit').hits, rows = hits.map((h) => db.prepare("SELECT * FROM symbol WHERE area = 'kit' AND name = ?").get(h.ref)).filter(Boolean);
    if (!rows.length) throw new Error(`nothing in the kit is called "${name}"; "kit" lists the packages`);
    return out.rows('exports', rows, (s) => `${s.package}: ${symbolLine(s)} · ${short(s.path)}:${s.line}`);
  }
  out.data.exports = exact;
  for (const s of exact) {
    out.line(join(s.signature, `${s.path}:${s.line}`));
    if (s.doc) out.line(`  ${s.doc}`);
    // The option types in the signature are what the caller has to fill in.
    const types = new Set([s.name, ...s.signature.matchAll(/\b[A-Z][A-Za-z]+(?:Options|Opts|Spec|Def|Shape|Plan|Params|Style|Options)\b/g)].map((t) => (typeof t === 'string' ? t : t[0])));
    for (const t of types) {
      const of = db.prepare("SELECT s.* FROM symbol s WHERE s.name = ? AND s.area IN ('kit', 'contracts') AND s.kind IN ('interface', 'class', 'type') ORDER BY s.package = ? DESC, s.area = 'kit' DESC").get(t, s.package);
      if (!of) continue;
      const list = db.prepare('SELECT * FROM member WHERE symbol_id = ? ORDER BY id').all(of.id);
      if (list.length) out.rows(`type ${t}`, list, memberLine, { title: `${of.kind} ${t}`, limit: Math.max(out.limit, 40) });
      else if (t !== s.name) out.line(`  ${of.signature}`);
    }
  }
}

export function prop(db, out, [text]) {
  const exact = db.prepare('SELECT * FROM prop WHERE id = ?').get(text ?? '');
  const rows = text ? search(db, text, 'prop').hits.map((h) => db.prepare('SELECT * FROM prop WHERE id = ?').get(h.ref)) : db.prepare('SELECT * FROM prop ORDER BY file, id').all();
  const line = (p) => join(p.id, p.about, p.seats && `${p.seats} spots`, p.breaks_at && `breaks at ${p.breaks_at} m/s`, p.tags && `[${p.tags}]`);
  if (!text) return out.rows('props', tally(rows.map((p) => p.file?.split('/').slice(-2).join('/') ?? '?')), ([f, n]) => `${f} ${n}: ${rows.filter((p) => p.file?.endsWith(f)).slice(0, 12).map((p) => p.id).join(' ')}${n > 12 ? ' …' : ''}`, { limit: 80, title: `${rows.length} props; "prop <word>" searches` });
  if (!rows.length) throw new Error(`no prop for "${text}"; "prop" lists them by file`);
  out.rows('props', exact ? [exact, ...rows.filter((p) => p.id !== text)] : rows, line);
  if (exact) out.line(`${exact.id}: ${exact.file} · used by ${db.prepare("SELECT kind, id FROM content_link WHERE to_kind = 'prop' AND to_id = ?").all(text).map((u) => `${u.kind} ${u.id}`).join(', ') || 'no item'}`);
}

/** Who owns a file or folder, who uses it, what it uses, who touched it last. */
export function who(db, out, [name]) {
  if (!name) throw new Error('who <file or folder>');
  const file = relative(ROOT, resolve(process.env.INIT_CWD ?? ROOT, name)).startsWith('..') ? name : [relative(ROOT, resolve(ROOT, name)), relative(ROOT, resolve(process.env.INIT_CWD ?? ROOT, name))].find((f) => existsSync(path(ROOT, f)));
  if (!file) throw new Error(`${name} does not exist; try: find ${name.split('/').at(-1)}`);
  const folder = statSync(path(ROOT, file)).isDirectory(), under = folder ? `${file}/%` : file, unit = folder ? file : unitOf(file);
  const owner = db.prepare('SELECT * FROM module WHERE ? = folder OR ? LIKE folder || \'/%\'').get(file, file);
  const files = db.prepare('SELECT count(*) AS n, sum(lines) AS l FROM code_file WHERE path LIKE ?').get(under);
  out.fact('path', { file, unit, module: owner?.id ?? null }, join(file, owner ? `module ${owner.id} (${owner.layer}): ${owner.summary.slice(0, 120)}` : `part of ${unit}`, files.n && `${files.n} files, ${files.l} lines`));
  const packs = db.prepare('SELECT kind, id, tr, note FROM content WHERE folder = ? OR folder LIKE ? OR ? LIKE folder || \'/%\'').all(file, under, file);
  out.rows('content', packs, (c) => join(`${c.kind} ${c.id}`, c.tr, c.note), { title: 'content' });
  const uses = db.prepare(`SELECT ${folder ? 'f.unit' : 'i.from_path'} AS u, count(DISTINCT i.from_path) AS n FROM code_import i JOIN code_file f ON f.path = i.from_path WHERE i.to_path LIKE ? AND i.from_path NOT LIKE ? GROUP BY 1 ORDER BY n DESC, u`).all(under, folder ? under : '');
  out.rows('importedBy', uses, (u) => `${u.u}${u.n > 1 ? ` (${u.n} files)` : ''}`, { title: 'imported by' });
  const needs = db.prepare('SELECT DISTINCT to_path AS p FROM code_import WHERE from_path LIKE ? AND to_path NOT LIKE ? ORDER BY 1').all(under, folder ? under : '').map((r) => r.p);
  out.rows('imports', tally(needs.map((p) => (folder ? unitOf(p) : p))), ([p, n]) => `${p}${n > 1 ? ` (${n} files)` : ''}`, { title: 'imports', limit: 10 });
  const names = db.prepare('SELECT name, signature, line FROM symbol WHERE path = ? ORDER BY line').all(file);
  out.rows('exports', names, (s) => `${s.line}: ${s.signature.slice(0, 150)}`, { title: 'exports' });
  try {
    const log = execFileSync('git', ['log', '-3', '--format=%h %ar %s', '--', file], { cwd: ROOT, encoding: 'utf8' }).trim();
    if (log) out.fact('log', log.split('\n'), `last commits:\n  ${log.replaceAll('\n', '\n  ')}`);
  } catch {
    // Not a git checkout: the rest of the answer still holds.
  }
}
