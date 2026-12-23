/** Invented songs and artists. Turkish grammar is applied to the words, so new ones can be added freely. */
import type { Rng } from '@contracts';

const VOWEL = /[aâıoueiöü]/;
const lastVowel = (w: string): string => [...w].reverse().find((ch) => VOWEL.test(ch)) ?? 'a';
const HIGH: Record<string, string> = { a: 'ı', â: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' };
const LOW: Record<string, string> = { a: 'a', â: 'a', ı: 'a', o: 'a', u: 'a', e: 'e', i: 'e', ö: 'e', ü: 'e' };
const HARD = /[fstkçşhp]$/;
const endsInVowel = (w: string): boolean => VOWEL.test(w[w.length - 1]!);
/** `kitap` -> `kitab-`, before a suffix that starts with a vowel. */
const soften = (w: string): string => {
  if (w.replace(/[^aâıoueiöü]/g, '').length < 2) return w;
  return w.replace(/k$/, 'ğ').replace(/p$/, 'b').replace(/ç$/, 'c');
};

export const suffix = {
  /** in, at: `gecede`, `sokakta` */
  at: (w: string): string => `${w}${HARD.test(w) ? 't' : 'd'}${LOW[lastVowel(w)]}`,
  /** from: `geceden` */
  from: (w: string): string => `${w}${HARD.test(w) ? 't' : 'd'}${LOW[lastVowel(w)]}n`,
  /** my: `gecem`, `yolum` */
  my: (w: string): string => (endsInVowel(w) ? `${w}m` : `${soften(w)}${HIGH[lastVowel(w)]}m`),
  /** its: `gecesi`, `yolu` */
  its: (w: string): string => (endsInVowel(w) ? `${w}s${HIGH[lastVowel(w)]}` : `${soften(w)}${HIGH[lastVowel(w)]}`),
  /** of: `gecenin`, `yolun` */
  of: (w: string): string => (endsInVowel(w) ? `${w}n${HIGH[lastVowel(w)]}n` : `${soften(w)}${HIGH[lastVowel(w)]}n`),
  /** -less: `uykusuz` */
  without: (w: string): string => `${w}s${HIGH[lastVowel(w)]}z`,
  /** plural: `geceler` */
  many: (w: string): string => `${w}l${LOW[lastVowel(w)]}r`,
};

const capital = (text: string): string => text.split(' ').map((w) => (w ? w[0]!.toLocaleUpperCase('tr') + w.slice(1) : w)).join(' ');

export interface Lexicon {
  nouns: readonly string[];
  places: readonly string[];
  adjectives: readonly string[];
  /** Finished short lines: `Gel De Gör`. */
  phrases: readonly string[];
  artists: { first: readonly string[]; last: readonly string[]; groups: readonly string[] };
}

export function inventTitle(rng: Rng, w: Lexicon): string {
  const n = rng.pick(w.nouns);
  const m = rng.pick(w.nouns.filter((x) => x !== n));
  const place = rng.pick(w.places);
  const adj = rng.pick(w.adjectives);
  const forms = [
    () => `${adj} ${n}`, () => `${suffix.at(place)} ${n}`, () => `${suffix.of(n)} ${suffix.its(m)}`, () => suffix.my(n),
    () => `${place} ${suffix.its(n)}`, () => `${suffix.without(n)} ${m}`, () => `${suffix.from(place)} ${n}`, () => `${n} ${n}`, () => `${adj} ${suffix.many(n)}`,
    () => rng.pick(w.phrases), () => `${rng.pick(w.phrases)}`,
  ];
  return capital(rng.pick(forms)());
}

export function inventArtist(rng: Rng, w: Lexicon): string {
  if (w.artists.groups.length && rng.chance(0.45)) return rng.pick(w.artists.groups);
  return `${rng.pick(w.artists.first)} ${rng.pick(w.artists.last)}`;
}
