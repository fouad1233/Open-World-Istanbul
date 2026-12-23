#!/usr/bin/env node
/**
 * Architecture rules that keep the project pluggable: `npm run -s check [-- <path prefix>...]`.
 *
 *  1. Every code folder has a README.md with a mermaid block diagram.
 *  2. Imports only cross the allowed borders; modules and content never import each other.
 *  3. Manifests match the folder, the contracts and the services and events the code really uses.
 *  4. Files stay small, `Math.random` stays out of world content.
 */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';
import { ROOT } from '../lib/dev-server.mjs';

const only = process.argv.slice(2).map((p) => relative(ROOT, resolve(process.cwd(), p)));
const errors = [], warnings = [];
const say = (list, file, text) => {
  if (!only.length || only.some((p) => file.startsWith(p))) list.push(`${file}: ${text}`);
};
const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => {
  if (e.name.startsWith('.') || ['node_modules', 'dist', '__pycache__'].includes(e.name)) return [];
  const p = `${dir}/${e.name}`;
  return e.isDirectory() ? walk(p) : [p];
});
const files = ['src', 'dev', 'tools'].flatMap(walk);
const code = files.filter((f) => /\.(ts|mjs|py)$/.test(f));

// 1. README with a diagram in every folder that holds code.
for (const dir of new Set(code.map((f) => dirname(f)))) {
  const readme = join(ROOT, dir, 'README.md');
  if (!existsSync(readme)) say(errors, dir, 'README.md yok');
  else if (!readFileSync(readme, 'utf8').includes('```mermaid')) say(errors, `${dir}/README.md`, 'blok diyagram (mermaid) yok');
}

// 2. Borders.
const ALIAS = { '@contracts': 'src/contracts', '@core': 'src/core', '@kit': 'src/kit', '@modules': 'src/modules', '@content': 'src/content' };
/** The unit a file belongs to; imports inside one unit are free. */
const unit = (f) => {
  const p = f.split('/');
  if (p[0] !== 'src') return p[0];
  if (p[1] === 'modules' || p[1] === 'content') return p.slice(0, Math.min(4, p.length - 1)).join('/');
  return p.length > 2 ? `src/${p[1]}` : 'src';
};
const ALLOWED = { 'src/contracts': [], 'src/core': ['src/contracts'], 'src/kit': ['src/contracts', 'src/core'] };
for (const f of code.filter((x) => x.startsWith('src/') && x.endsWith('.ts'))) {
  const text = readFileSync(join(ROOT, f), 'utf8');
  const own = unit(f);
  for (const m of text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g)) {
    const spec = m[1];
    let to = null;
    if (spec.startsWith('.')) to = relative(ROOT, resolve(ROOT, dirname(f), spec));
    else {
      const a = Object.keys(ALIAS).find((k) => spec === k || spec.startsWith(`${k}/`));
      if (a) to = ALIAS[a] + spec.slice(a.length);
      else if (spec === 'three') say(errors, f, 'import from "three/webgpu" and "three/tsl", not "three"');
      if (!a) continue;
    }
    if (spec.startsWith('.') && !/\.\w+$/.test(spec)) say(errors, f, `import needs a file extension: ${spec}`);
    const target = unit(/\.\w+$/.test(to) ? to : `${to}/index.ts`);
    if (target === own || own === 'src') continue;
    const allowed = ALLOWED[own] ?? ['src/contracts', 'src/core', 'src/kit'];
    // World definitions are plain data, open to everyone.
    if (/^worlds\/.*\.json$/.test(to)) continue;
    if (!allowed.includes(target)) say(errors, f, `may not import ${target} (${spec}); use a service or an event`);
  }
  const lines = text.split('\n').length;
  if (lines > 700) say(warnings, f, `${lines} satır; bölünmeli`);
  if (/Math\.random\(/.test(text) && /^src\/(content|kit|modules\/engine)/.test(f) && !/audio|radio|vfx/.test(f)) say(warnings, f, 'Math.random: use ctx.rng(...) or b.random()');
}

// 3. Manifests.
const contracts = files.filter((f) => f.startsWith('src/contracts/') && f.endsWith('.ts')).map((f) => readFileSync(join(ROOT, f), 'utf8'));
const members = (iface) => new Set(contracts.flatMap((t) => [...t.matchAll(new RegExp(`interface ${iface}[^{]*\\{([\\s\\S]*?)\\n\\s*\\}\\n`, 'g'))].flatMap((m) => [...m[1].matchAll(/^\s*'?([\w:-]+)'?\s*:/gm)].map((x) => x[1]))));
const services = members('ServiceMap'), events = members('GameEventMap');
const provided = new Map();
for (const dir of files.filter((f) => /^src\/modules\/[^/]+\/[^/]+\/index\.ts$/.test(f)).map((f) => dirname(f))) {
  const file = `${dir}/manifest.json`;
  if (!existsSync(join(ROOT, file))) {
    say(errors, dir, 'manifest.json yok');
    continue;
  }
  let m;
  try {
    m = JSON.parse(readFileSync(join(ROOT, file), 'utf8'));
  } catch (e) {
    say(errors, file, `JSON bozuk: ${e.message}`);
    continue;
  }
  if (m.id !== basename(dir)) say(errors, file, `id "${m.id}" klasör adıyla aynı olmalı`);
  if (m.layer !== dir.split('/')[2]) say(errors, file, `layer "${m.layer}" klasörle uyuşmuyor`);
  if (!m.title?.tr || !m.title?.en || !m.summary) say(errors, file, 'title.tr, title.en ve summary gerekli');
  for (const s of [...(m.provides ?? []), ...(m.requires ?? []), ...(m.optional ?? [])]) if (!services.has(s)) say(errors, file, `bilinmeyen servis "${s}"`);
  for (const e of [...(m.emits ?? []), ...(m.listens ?? [])]) if (!events.has(e)) say(errors, file, `bilinmeyen olay "${e}"`);
  for (const s of m.provides ?? []) {
    if (provided.has(s)) say(errors, file, `"${s}" servisini ${provided.get(s)} de sağlıyor`);
    provided.set(s, m.id);
  }
  const text = code.filter((f) => f.startsWith(`${dir}/`) && !f.endsWith('.test.ts')).map((f) => readFileSync(join(ROOT, f), 'utf8')).join('\n');
  const used = (re) => new Set([...text.matchAll(re)].map((x) => x[1]));
  const declared = (name, list, re, hint) => {
    for (const s of used(re)) if (!list.includes(s)) say(errors, file, `kod "${s}" kullanıyor ama ${name} içinde yok${hint ?? ''}`);
  };
  declared('requires', [...(m.requires ?? []), ...(m.provides ?? [])], /services\.get\(\s*'([^']+)'/g);
  declared('optional', [...(m.optional ?? []), ...(m.requires ?? []), ...(m.provides ?? [])], /services\.tryGet\(\s*'([^']+)'/g);
  declared('provides', m.provides ?? [], /services\.provide\(\s*'([^']+)'/g);
  declared('emits', m.emits ?? [], /\.emit\(\s*'([^']+)'/g);
  declared('listens', m.listens ?? [], /events\.(?:on|once)\(\s*'([^']+)'/g);
}

// 4. Content manifests must at least parse and carry the folder name.
for (const f of files.filter((x) => /^src\/content\/(districts|vehicles)\/[^/]+\/(district|vehicle)\.json$/.test(x))) {
  try {
    const m = JSON.parse(readFileSync(join(ROOT, f), 'utf8'));
    if (m.id !== basename(dirname(f))) say(errors, f, `id "${m.id}" klasör adıyla aynı olmalı`);
    for (const l of m.landmarks ?? []) if (!existsSync(join(ROOT, dirname(f), `${l.file}.ts`))) say(errors, f, `simge yapı dosyası yok: ${l.file}.ts`);
  } catch (e) {
    say(errors, f, `JSON bozuk: ${e.message}`);
  }
}
for (const f of files.filter((x) => /\.(png|jpe?g|webp|glb|gltf|mp3|ogg|wav)$/i.test(x) && statSync(join(ROOT, x)).size > 2e6)) say(warnings, f, 'dosya 2 MB üstünde');

if (warnings.length) console.log(`UYARI\n${warnings.map((w) => `  ${w}`).join('\n')}`);
if (errors.length) console.log(`HATA\n${errors.map((e) => `  ${e}`).join('\n')}`);
console.log(`${code.length} kod dosyası, ${errors.length} hata, ${warnings.length} uyarı`);
process.exit(errors.length ? 1 : 0);
