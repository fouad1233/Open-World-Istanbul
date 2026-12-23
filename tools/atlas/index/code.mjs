/** Modules, services, events, contracts, kit and jobs. Every file is scanned once per change; the tables are made anew from the results. */
import { readdirSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { ROOT, read } from '../paths.mjs';
import { declarations, references } from './scan.mjs';
import { dropThings, thingWriter } from './things.mjs';

const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]));

export const units = () => walk('src').filter((f) => (f.endsWith('.ts') && !f.endsWith('.test.ts')) || /^src\/modules\/[^/]+\/[^/]+\/manifest\.json$/.test(f)).map((f) => ({ key: f, files: [f] }));

const ALIAS = { '@contracts': 'src/contracts', '@core': 'src/core', '@kit': 'src/kit' };
/** The folder a file belongs to: a module, a content pack, a kit package. */
export function unitOf(path) {
  const p = path.split('/');
  if (p[1] === 'modules' || p[1] === 'content') return p.slice(0, Math.min(4, p.length - (p.length > 4 ? 0 : 1))).join('/');
  return p.length > 3 ? p.slice(0, 3).join('/') : p.slice(0, Math.max(1, p.length - 1)).join('/');
}

function target(from, spec) {
  if (spec.startsWith('.')) return normalize(join(dirname(from), spec));
  const a = Object.keys(ALIAS).find((k) => spec === k || spec.startsWith(`${k}/`));
  return a ? ALIAS[a] + (spec === a ? '/index.ts' : spec.slice(a.length)) : null;
}

export function extract(changed, before) {
  for (const u of changed) {
    try {
      const text = read(u.key).toString();
      if (u.key.endsWith('.json')) {
        u.facts = JSON.stringify({ manifest: JSON.parse(text) });
        continue;
      }
      const contract = u.key.startsWith('src/contracts/');
      u.facts = JSON.stringify({
        lines: text.split('\n').length,
        imports: [...new Set([...text.matchAll(/(?:from|import)\s*\(?\s*'([^']+)'/g)].map((m) => target(u.key, m[1])).filter(Boolean))],
        refs: contract ? [] : references(text),
        symbols: contract || /^src\/(kit|core)\//.test(u.key) ? declarations(text, { all: contract }) : [],
        job: /^src\/modules\/.*\/jobs\//.test(u.key) && /defineJob<'([^']+)'>/.exec(text)?.[1] || undefined,
        jobDoc: /^\/\*\*(.*?)\*\//ms.exec(text)?.[1].replace(/\s*\*\s*/g, ' ').trim(),
      });
    } catch (e) {
      u.error = String(e.message).split('\n')[0];
      u.facts = before(u.key) ?? null;
    }
  }
}

export function write(db) {
  for (const t of ['job', 'code_ref', 'module_event', 'module_service', 'event', 'service', 'module', 'member', 'symbol', 'code_import', 'code_file']) db.exec(`DELETE FROM ${t}`);
  dropThings(db, 'code');
  const put = thingWriter(db), into = (t, n) => db.prepare(`INSERT OR IGNORE INTO ${t} VALUES (${'?,'.repeat(n).slice(0, -1)})`);
  const files = db.prepare("SELECT key, facts FROM source WHERE domain = 'code' AND facts IS NOT NULL ORDER BY key").all().map((r) => ({ path: r.key, ...JSON.parse(r.facts) }));
  const fileRow = into('code_file', 3), importRow = into('code_import', 2), symbolRow = into('symbol', 9), memberRow = into('member', 6), refRow = into('code_ref', 6), jobRow = into('job', 4);
  const serviceRow = into('service', 3), eventRow = into('event', 4), moduleRow = into('module', 8), useService = into('module_service', 3), useEvent = into('module_event', 3);
  const code = files.filter((f) => !f.manifest), manifests = files.filter((f) => f.manifest);
  for (const f of code) fileRow.run(f.path, unitOf(f.path), f.lines);
  for (const { manifest: m, path } of manifests) {
    moduleRow.run(m.id, m.layer, m.title?.tr, m.title?.en, m.summary, dirname(path), m.order ?? 100, m.enabled === false ? 0 : 1);
    put('code', { type: 'module', ref: m.id, label: m.id, note: m.summary, words: `${m.title?.tr} ${m.title?.en} ${m.summary}`, weight: 30 });
  }
  for (const f of code) {
    for (const i of f.imports) importRow.run(f.path, i);
    for (const r of f.refs) refRow.run(null, f.path, r.line, r.what, r.verb, r.target);
    const [, area, pack] = f.path.split('/');
    for (const s of f.symbols) {
      const pkg = area === 'kit' && f.path.split('/').length > 3 ? pack : area, { lastInsertRowid: id } = symbolRow.run(null, area, pkg, s.name, s.kind, s.sig, s.doc, f.path, s.line);
      for (const m of s.members ?? []) memberRow.run(null, id, m.name, m.sig, m.doc, m.line);
      if (area === 'contracts' && s.name === 'ServiceMap') for (const m of s.members ?? []) {
        serviceRow.run(m.name, m.sig.replace(/^[^:]*:\s*/, ''), f.path);
        put('code', { type: 'service', ref: m.name, label: m.name, note: m.sig, words: m.doc, weight: 29 });
      }
      if (area === 'contracts' && s.name === 'GameEventMap') for (const m of s.members ?? []) {
        eventRow.run(m.name, m.sig.replace(/^'[^']*'\s*:\s*/, ''), m.doc, f.path);
        put('code', { type: 'event', ref: m.name, label: m.name, note: m.sig.slice(0, 120), words: m.doc, weight: 28 });
      }
      if (area !== 'contracts' || !['ServiceMap', 'GameEventMap'].includes(s.name)) put('code', { type: area === 'contracts' ? 'contract' : area, ref: s.name, label: s.name, note: s.doc.slice(0, 120) || s.kind, words: `${s.name.replace(/([a-z])([A-Z])/g, '$1 $2')} ${s.doc} ${pkg}`, weight: s.kind === 'type' || s.kind === 'interface' ? 3 : 6 });
    }
    if (f.job) {
      jobRow.run(f.job, manifests.find((m) => f.path.startsWith(`${dirname(m.path)}/`))?.manifest.id ?? null, f.path, f.jobDoc ?? '');
      put('code', { type: 'job', ref: f.job, label: f.job, note: f.path, words: f.jobDoc, weight: 10 });
    }
  }
  // A manifest may name a service nobody has declared yet: it gets a row without a type.
  for (const { manifest: m } of manifests) {
    for (const role of ['provides', 'requires', 'optional']) for (const s of m[role] ?? []) serviceRow.run(s, null, null), useService.run(m.id, s, role);
    for (const role of ['emits', 'listens']) for (const e of m[role] ?? []) eventRow.run(e, null, null, null), useEvent.run(m.id, e, role);
  }
}
