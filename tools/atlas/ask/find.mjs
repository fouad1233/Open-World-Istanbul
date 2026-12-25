/** Name search: every word may be cut short, accents do not matter, a typing error is forgiven. */
import { fold } from '../geo.mjs';
import { join } from './out.mjs';
import { ll } from './where.mjs';

const CUT = 1500;

function distance(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** The most frequent known word close to a word nobody uses. */
function correct(db, word) {
  if (word.length < 4) return null;
  const max = word.length > 6 ? 2 : 1;
  let best = null;
  for (const { term, doc } of db.prepare('SELECT term, doc FROM thing_words WHERE term >= ? AND term < ?').iterate(word[0], `${word[0]}\uffff`)) {
    const d = Math.min(distance(word, term, max), distance(word, term.slice(0, word.length), max));
    if (d <= max && (!best || d < best.d || (d === best.d && doc > best.doc))) best = { term, doc, d };
  }
  return best?.term ?? null;
}

export function search(db, text, type = null) {
  let words = fold(text ?? '').split(' ').filter(Boolean);
  // `place` types of the map have a dot: shop.bakery, or shop. for all shops.
  const poi = type?.includes('.') ? type : null, only = poi ? 'place' : type;
  const filter = `${only ? 'AND t.type = @type' : ''} ${poi ? 'AND t.note GLOB @poi' : ''}`, args = { ...(only ? { type: only } : {}), ...(poi ? { poi: `${poi}*` } : {}) };
  if (!words.length) return { hits: db.prepare(`SELECT * FROM thing t WHERE 1 ${filter} ORDER BY weight DESC, label LIMIT 5000`).all(args), used: '' };
  const run = (query) => db.prepare(`SELECT t.* FROM thing_fts f JOIN thing t ON t.id = f.rowid WHERE thing_fts MATCH @query ${filter} ORDER BY t.weight DESC LIMIT ${CUT}`).all({ ...args, query });
  const both = (w) => [...run(w.map((x) => `"${x}"*`).join(' ')), ...run(`^ "${w[0]}" ${w.slice(1).map((x) => `"${x}"*`).join(' ')}`)];
  let hits = both(words), used = '';
  if (!hits.length) {
    const known = db.prepare('SELECT 1 FROM thing_words WHERE term >= ? AND term < ? LIMIT 1');
    const better = words.map((w) => (known.get(w, `${w}\uffff`) ? w : (correct(db, w) ?? w)));
    if (better.join() !== words.join()) {
      hits = both(better);
      if (hits.length) (used = better.join(' ')), (words = better);
    }
  }
  const phrase = words.join(' '), seen = new Set();
  hits = hits.filter((h) => !seen.has(h.id) && seen.add(h.id)).map((h) => {
    const l = fold(h.label), exact = l === phrase || h.ref === text ? 60 : l.startsWith(`${phrase} `) ? 22 : ` ${l} `.includes(` ${phrase} `) ? 14 : l.includes(phrase) ? 6 : 0;
    return { ...h, score: h.weight + exact };
  }).sort((a, b) => b.score - a.score || a.label.length - b.label.length);
  return { hits, used };
}

const ALIASES = { poi: 'place', mahalle: 'neighbourhood', street: 'road', bridge: 'building' };

export function find(db, out, [text], { type }) {
  const { hits, used } = search(db, text, ALIASES[type] ?? type ?? null);
  if (used) out.fact('used', used, `nothing for "${text}", searched for "${used}"`);
  const rows = hits.map(({ type: t, ref, label, note, x, z }) => ({ type: t, ref, label, note, at: x === null ? undefined : ll(x, z) }));
  if (!rows.length) {
    const types = db.prepare('SELECT type, count(*) AS n FROM thing GROUP BY type ORDER BY n DESC').all();
    out.fact('types', types, `nothing found. Types: ${types.map((t) => `${t.type} ${t.n}`).join(', ')}; map types as shop.bakery`);
  }
  out.rows('hits', rows, (r) => join(r.type, r.ref === r.label || r.type === 'road' || r.type === 'place' ? null : r.ref, r.label, r.note, r.at));
}
