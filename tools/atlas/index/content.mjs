/** Districts, the plan of the 100 pieces, props and every content pack. Packs written in code are imported and asked, not parsed. */
import { existsSync, globSync, readdirSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { fold, parseOsm, toXZ } from '../geo.mjs';
import { ROOT, read, readJson } from '../paths.mjs';
import { dropThings, thingWriter } from './things.mjs';

const PIECES = 'worlds/istanbul/pieces.json', PROPS = 'src/kit/props';
/** Folder name -> kind in the database. */
const SINGULAR = { activities: 'activity', characters: 'character', cheats: 'cheat', interiors: 'interior', items: 'item', missions: 'mission', radio: 'radio', rail: 'rail', shops: 'shop', vehicles: 'vehicle' };

const list = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).filter((e) => !e.name.startsWith('.'));
const walk = (dir) => list(dir).flatMap((e) => (e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`])).filter((f) => /\.(ts|json)$/.test(f) && !f.endsWith('.test.ts'));

export function units() {
  const out = [{ key: 'pieces', files: [PIECES] }, { key: 'props', files: walk(PROPS) }];
  for (const kind of list('src/content').filter((e) => e.isDirectory())) for (const e of list(`src/content/${kind.name}`)) {
    const path = `src/content/${kind.name}/${e.name}`;
    if (e.isDirectory()) {
      const files = walk(path);
      if (files.length) out.push({ key: `pack:${path}`, files });
    } else if (e.name.endsWith('.json')) out.push({ key: `pack:${path}`, files: [path] });
  }
  return out;
}

const ALIAS = { '@contracts': 'src/contracts', '@core': 'src/core', '@kit': 'src/kit' };
let hooked = false;

/** `import.meta.glob` of Vite with `eager: true`: enough for packs that collect their own chapters. */
globalThis.atlasGlob = (from) => (patterns, { import: pick } = {}) => {
  const all = [patterns].flat(), dir = join(fileURLToPath(from), '..'), abs = (g) => (g.startsWith('/') ? join(ROOT, g) : join(dir, g)), require = createRequire(from);
  const files = globSync(all.filter((g) => !g.startsWith('!')).map(abs), { exclude: all.filter((g) => g.startsWith('!')).map((g) => abs(g.slice(1))) }).sort();
  return Object.fromEntries(files.map((f) => [f, pick ? require(f)[pick] : require(f)]));
};

/** Imports a TypeScript file of the game in Node; the path aliases are those of tsconfig.json. */
function load(path) {
  if (!hooked) registerHooks({
    resolve(spec, context, next) {
      const a = Object.keys(ALIAS).find((k) => spec === k || spec.startsWith(`${k}/`));
      return next(a ? pathToFileURL(join(ROOT, ALIAS[a], spec === a ? 'index.ts' : spec.slice(a.length + 1))).href : spec, context);
    },
    load(url, context, next) {
      const file = next(url, context);
      if (url.includes('/src/content/') && file.source) {
        const text = file.source.toString();
        if (text.includes('import.meta.glob')) return { ...file, source: text.replaceAll('import.meta.glob', 'globalThis.atlasGlob(import.meta.url)') };
      }
      return file;
    },
  });
  hooked = true;
  return import(pathToFileURL(join(ROOT, path)).href);
}

/** What JSON can hold, without the long parts (room plans, name lists, drawings). */
const plain = (v) => Object.fromEntries(Object.entries(v).filter(([k, x]) => typeof x !== 'function' && x !== undefined && !['drawings', 'names', 'greetings', 'thanks', 'plan', 'furniture', 'lines'].includes(k) && JSON.stringify(x)?.length < 1500));

export async function extract(changed, before) {
  for (const u of changed) {
    try {
      if (u.key === 'pieces') u.facts = read(PIECES).toString();
      else if (u.key === 'props') {
        const { PROPS: all } = await load(`${PROPS}/index.ts`);
        const text = u.files.filter((f) => !f.endsWith('index.ts')).map((f) => [f, read(f).toString()]);
        const fileOf = (id) => text.find(([, t]) => new RegExp(`(^|[\\s{,])(['"]${id}['"]|${/^\w+$/.test(id) ? id : '$^'})\\s*[:(]`, 'm').test(t))?.[0] ?? null;
        u.facts = JSON.stringify(Object.entries(all).map(([id, p]) => ({ id, about: p.about, file: fileOf(id), mass: p.mass, breaksAt: p.breaksAt, seats: p.spots?.length, tags: p.tags })));
      } else u.facts = JSON.stringify(await pack(u.key.slice(5)));
    } catch (e) {
      u.error = String(e?.message ?? e).split('\n')[0].replace(/ imported from .*/, '').slice(0, 300);
      const [, , folder, id] = u.key.split('/');
      // Never loaded before: at least its name can be found.
      u.facts = before(u.key) ?? (id ? JSON.stringify({ kind: SINGULAR[folder] ?? folder, folder: u.key.slice(5), entries: folder === 'districts' ? [] : [{ id, name: id }] }) : null);
    }
  }
}

async function pack(path) {
  const [, , folder, name] = path.split('/'), kind = SINGULAR[folder] ?? folder;
  if (folder === 'districts') return { kind: 'district', folder: path, entries: [readJson(`${path}/district.json`)] };
  if (path.endsWith('.json')) return { kind, folder: path, entries: [readJson(path)] };
  const json = `${path}/${kind}.json`;
  if (existsSync(join(ROOT, json))) return { kind, folder: path, entries: [readJson(json)] };
  const mod = (await load(`${path}/index.ts`)).default, entries = Array.isArray(mod) ? mod : Array.isArray(mod?.cheats) ? mod.cheats : [mod], row = (e) => ({ id: e.id ?? e.code ?? name, ...plain(e) });
  return { kind, folder: path, entries: entries.filter(Boolean).map(row), ...(kind === 'shop' && mod.goods && { goods: mod.goods.map(row) }) };
}

const NOTE = {
  vehicle: (e) => [e.class, e.kind, e.dimensions?.length && `${e.dimensions.length} m`, e.price && `${e.price} TL`],
  item: (e) => [e.kind, e.price && `${e.price} TL`],
  shop: (e) => [e.keeper && `keeper ${e.keeper}`, e.opens !== undefined && `${e.opens}-${e.closes} h`, `${e.stock?.length ?? 0} goods`],
  interior: (e) => [e.size && `${e.size.x}x${e.size.z} m`, e.price?.buy && `buy ${e.price.buy} TL`, e.price?.night && `night ${e.price.night} TL`],
  radio: (e) => [e.frequency, e.genre?.en],
  cheat: (e) => [e.category, e.toggle && 'toggle'],
  character: (e) => [e.walkSpeed && `${e.walkSpeed} m/s`, e.tags?.join(' ')],
  mission: (e) => [e.kind],
  rail: (e) => [e.kind, e.vehicle, `every ${e.headwaySeconds} s`],
};

/** [relation, kind, id] of everything a pack points at. */
function links(kind, e) {
  const out = [], add = (rel, to, id) => typeof id === 'string' && id && out.push([rel, to, id]);
  if (kind === 'shop') {
    add('interior', 'interior', e.interior);
    add('keeper', 'character', e.keeper);
    for (const s of e.stock ?? []) add('sells', 'item', typeof s === 'string' ? s : (s.item ?? s.id));
    for (const p of e.poiTypes ?? []) add('map type', 'poi_type', p);
  }
  if (kind === 'item') {
    add('in hand', 'prop', e.prop);
    add('cooks into', 'item', e.cooksInto?.item);
  }
  if (kind === 'rail') add('train', 'vehicle', e.vehicle);
  if (kind === 'character') add('carries', 'prop', e.carries);
  if (kind === 'interior') for (const n of e.npcs ?? []) add('person', 'character', n.archetype);
  if (kind === 'mission') for (const m of e.requires ?? []) add('after', 'mission', m);
  return out;
}

const name = (n) => (typeof n === 'string' ? { tr: n, en: n } : { tr: n?.tr ?? '', en: n?.en ?? '' });
const GENERIC = new Set('mosque camii cami church kilisesi palace sarayi tower kulesi the of and square meydani bridge koprusu fountain cesmesi with new yeni museum muzesi house park station'.split(' '));

/** Is this landmark the thing the plan asks for? Every telling word of one of its names occurs in the text of the wish. */
export function fulfils(wish, landmark) {
  const words = new Set(fold(wish).split(' '));
  return [landmark.tr, landmark.en, landmark.id.replaceAll('-', ' ')].some((n) => {
    const all = fold(n).split(' ').filter(Boolean), telling = all.filter((w) => !GENERIC.has(w) && w.length > 1);
    return all.length > 0 && (telling.length ? telling : all).every((w) => words.has(w)) && (telling.length > 0 || all.length > 1);
  });
}

export function write(db) {
  // A few thousand rows: made anew from the stored facts every time.
  for (const t of ['content_link', 'content', 'prop', 'district_place', 'piece_wish', 'landmark_clear', 'landmark', 'district_neighbourhood', 'district', 'piece_neighbourhood', 'piece_border', 'piece']) db.exec(`DELETE FROM ${t}`);
  dropThings(db, 'content');
  const put = thingWriter(db), into = (t, n) => db.prepare(`INSERT OR IGNORE INTO ${t} VALUES (${'?,'.repeat(n).slice(0, -1)})`);
  const facts = db.prepare("SELECT key, facts FROM source WHERE domain = 'content' AND facts IS NOT NULL ORDER BY key").all().map((r) => [r.key, JSON.parse(r.facts)]);
  const get = (key) => facts.find(([k]) => k === key)?.[1] ?? [];
  const packs = facts.filter(([k]) => k.startsWith('pack:')).map(([, f]) => f);

  const pieces = get('pieces'), pieceRow = into('piece', 13), border = into('piece_border', 2), pieceHood = into('piece_neighbourhood', 2);
  for (const p of pieces) {
    const [x, z] = toXZ(...p.focus);
    pieceRow.run(p.id, p.name.tr, p.name.en, p.municipality, p.side, x, z, p.areaKm2, ...(p.bounds ?? [null, null, null, null]), p.character);
    for (const h of p.neighbourhoods) pieceHood.run(p.id, h);
    put('content', { type: 'piece', ref: p.id, label: p.name.tr, note: `${p.municipality ?? ''} ${p.side}`.trim(), words: p.name.en, x, z, weight: 34 });
  }
  for (const p of pieces) for (const o of p.borders) border.run(p.id, o);

  const districtRow = into('district', 11), hood = into('district_neighbourhood', 2), landmarkRow = into('landmark', 13), clear = into('landmark_clear', 2), placeRow = into('district_place', 10);
  const landmarks = [];
  for (const { folder, entries } of packs.filter((p) => p.kind === 'district')) for (const d of entries) {
    const [x, z] = toXZ(...d.center), own = new Set(d.neighbourhoods);
    const piece = pieces.find((p) => p.id === d.id) ?? pieces.map((p) => [p, p.neighbourhoods.filter((h) => own.has(h)).length]).filter(([, n]) => n).sort((a, b) => b[1] - a[1])[0]?.[0];
    districtRow.run(d.id, piece?.id ?? null, d.name.tr, d.name.en, d.municipality, d.side, x, z, folder, d.style?.floors?.typical ?? null, d.about?.en ?? null);
    for (const h of own) hood.run(d.id, h);
    put('content', { type: 'district', ref: d.id, label: d.name.tr, note: `${d.municipality} ${d.side}`, words: d.name.en, x, z, weight: 36 });
    for (const l of d.landmarks ?? []) {
      const [lx, lz] = toXZ(...l.at), file = `${folder}/${l.file}.ts`;
      landmarkRow.run(l.id, d.id, l.name.tr, l.name.en, l.kind, file, existsSync(join(ROOT, file)) ? 1 : 0, lx, lz, l.headingDeg, l.height, l.radius, l.y ?? null);
      landmarks.push({ id: l.id, piece: piece?.id, tr: l.name.tr, en: l.name.en, x: lx, z: lz });
      for (const c of [l.clear, ...(l.clears ?? [])]) for (const o of c?.osm ?? []) if (parseOsm(o)) clear.run(l.id, parseOsm(o));
      put('content', { type: 'landmark', ref: l.id, label: l.name.tr, note: `${l.kind}, ${l.height} m, ${d.id}`, words: `${l.name.en} ${l.kind}`, x: lx, z: lz, weight: 40 });
    }
    for (const p of d.places ?? []) {
      const [px, pz] = toXZ(...p.at);
      placeRow.run(p.id, d.id, p.name.tr, p.name.en, p.type, p.shop ?? null, p.interior ?? null, px, pz, p.headingDeg ?? null);
      put('content', { type: 'spot', ref: `${d.id}/${p.id}`, label: p.name.tr, note: p.type, words: `${p.name.en} ${p.type}`, x: px, z: pz, weight: 20 });
    }
  }
  const wish = into('piece_wish', 5);
  for (const p of pieces) {
    const [x, z] = toXZ(...p.focus);
    for (const text of p.landmarks) {
      // `Hippodrome (Obelisk, Serpent Column)`: the obelisk alone is only a part of it.
      const close = landmarks.filter((l) => l.piece === p.id || Math.hypot(l.x - x, l.z - z) < 2500), whole = close.find((l) => fulfils(text.replace(/\(.*?\)/g, ' '), l)), done = whole ?? close.find((l) => fulfils(text, l));
      wish.run(null, p.id, text, done?.id ?? null, done && !whole ? 1 : 0);
      put('content', { type: 'wish', ref: p.id, label: text, note: done ? `built: ${done.id}` : 'not built', x, z, weight: 18 });
    }
  }

  const propRow = into('prop', 7);
  for (const p of get('props')) {
    propRow.run(p.id, p.about, p.file, p.mass ?? null, p.breaksAt ?? null, p.seats ?? 0, (p.tags ?? []).join(' '));
    put('content', { type: 'prop', ref: p.id, label: p.id, note: p.about, words: `${p.about} ${(p.tags ?? []).join(' ')}`, weight: 5 });
  }
  const row = into('content', 7), link = into('content_link', 5);
  // What only one kind of shop sells are items too: `modules/gameplay/shops` puts them into the inventory beside those of `content/items`.
  const goods = packs.filter((p) => p.goods).map((p) => ({ kind: 'item', folder: p.folder, entries: p.goods }));
  for (const { kind, folder, entries } of [...packs.filter((p) => p.kind !== 'district'), ...goods]) for (const e of entries) {
    const n = kind === 'vehicle' ? name(`${e.make} ${e.model}`) : name(e.name), note = (NOTE[kind]?.(e) ?? []).filter(Boolean).join(', ');
    row.run(kind, e.id, n.tr, n.en, folder, note, JSON.stringify(e));
    for (const l of links(kind, e)) link.run(kind, e.id, ...l);
    const at = e.start?.at ?? e.door?.at, [x, z] = at ? toXZ(...at) : [null, null];
    put('content', { type: kind, ref: e.id, label: n.tr || e.id, note, words: `${n.en} ${e.class ?? ''} ${(e.aliases ?? []).join(' ')}`, x, z, weight: kind === 'rail' ? 4 : 16 });
  }
}
