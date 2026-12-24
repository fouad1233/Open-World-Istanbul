/** Search that forgives missing dots, cedillas, abbreviations and one wrong letter. */

const FOLD: Readonly<Record<string, string>> = { ı: 'i', İ: 'i', I: 'i', ş: 's', Ş: 's', ğ: 'g', Ğ: 'g', ü: 'u', Ü: 'u', ö: 'o', Ö: 'o', ç: 'c', Ç: 'c', â: 'a', Â: 'a', î: 'i', Î: 'i', û: 'u', Û: 'u' };
/** Abbreviations and endings: `cad`, `caddesi` and `cadde` are one word. */
const SHORT: Readonly<Record<string, string>> = { cd: 'cadde', cad: 'cadde', sk: 'sokak', sok: 'sokak', mah: 'mahalle', mh: 'mahalle', blv: 'bulvar', bul: 'bulvar', hst: 'hastane', ist: 'istasyon', meyd: 'meydan',
  caddesi: 'cadde', sokagi: 'sokak', mahallesi: 'mahalle', bulvari: 'bulvar', hastanesi: 'hastane', istasyonu: 'istasyon', meydani: 'meydan', camii: 'cami', iskelesi: 'iskele' };

/** `Kuloğlu Sk.` -> `kuloglu sokak`: small letters without marks, words with one space between them. */
export function fold(text: string): string {
  const plain = text.replace(/[ıİIşŞğĞüÜöÖçÇâÂîÎûÛ]/g, (c) => FOLD[c]).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’`]/g, '');
  return plain.split(/[^a-z0-9]+/).filter(Boolean).map((w) => SHORT[w] ?? w).join(' ');
}

/** At most one letter added, missing, changed or two neighbours swapped at the start of `word`. */
export function almost(word: string, query: string): boolean {
  let i = 0;
  while (i < query.length && word[i] === query[i]) i++;
  if (i === query.length) return true;
  const rest = query.slice(i);
  return word.startsWith(rest.slice(1), i + 1) || word.startsWith(rest.slice(1), i) || word.startsWith(rest, i + 1)
    || (rest.length > 1 && word.startsWith(rest[1] + rest[0] + rest.slice(2), i));
}

/** 0 = no match; whole names first, then beginnings of names, of words, then near misses. `name` and `query` are folded. */
export function score(name: string, query: string): number {
  if (!query) return 0;
  if (name === query) return 100;
  if (name.startsWith(query)) return 80 + (10 * query.length) / name.length;
  if (name.includes(` ${query}`)) return 65 + (10 * query.length) / name.length;
  const words = name.split(' '), asked = query.split(' ');
  let sum = 0;
  for (const q of asked) {
    let best = 0;
    for (const [i, w] of words.entries()) {
      if (w.startsWith(q)) best = Math.max(best, i ? 0.8 : 1);
      else if (q.length > 3 && almost(w, q)) best = Math.max(best, 0.5);
    }
    if (!best) return 0;
    sum += best;
  }
  return (55 * sum) / asked.length - Math.max(0, words.length - asked.length);
}

export interface Findable {
  /** Already folded. */
  key: string;
  x: number;
  z: number;
  /** Known things before unknown ones: 0..20. */
  weight: number;
}

/** Best matches; of equally good ones the nearest first. */
export function find<T extends Findable>(items: Iterable<T>, text: string, near: { x: number; z: number }, limit: number): Array<{ item: T; points: number }> {
  const query = fold(text), out: Array<{ item: T; points: number }> = [];
  if (query.length < 2) return out;
  for (const item of items) {
    const s = score(item.key, query);
    if (s) out.push({ item, points: s + item.weight - Math.min(14, Math.hypot(item.x - near.x, item.z - near.z) / 1200) });
  }
  return out.sort((a, b) => b.points - a.points).slice(0, limit);
}

/** One line per thing: a bridge is a sight, a neighbourhood and a street of the same name in the same spot. Keeps the first. */
export function distinct<T extends { name: string; x: number; z: number }>(hits: readonly T[], reach = 400): T[] {
  const kept: T[] = [];
  for (const hit of hits) {
    const name = fold(hit.name);
    if (!kept.some((k) => fold(k.name) === name && Math.hypot(k.x - hit.x, k.z - hit.z) < reach)) kept.push(hit);
  }
  return kept;
}
