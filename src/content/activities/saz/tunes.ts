import type { LocalText } from '@contracts';
import type { ActivityNote } from '@contracts/ext/activities.ts';

/** Cents over the tonic of the degrees 0..7 and on. The second of hüseyni lies between the keys of a piano. */
const MAKAMS = { huseyni: [0, 160, 300, 500, 700, 890, 1000], hicaz: [0, 115, 385, 500, 700, 800, 1000], rast: [0, 200, 385, 500, 700, 900, 1085] };

export interface Tune {
  id: string;
  name: LocalText;
  makam: keyof typeof MAKAMS;
  /** Hertz. */
  tonic: number;
  /** Quarter notes per minute. */
  bpm: number;
  /** Eighths in a bar and the accents of its beats. */
  bar: number;
  accents: readonly number[];
  /** Phrases of `degree.eighths`; `-` = rest. Our own melodies in the manner of the region. */
  phrases: Readonly<Record<string, string>>;
  form: string;
  /** Share of the short notes the player has to play. */
  hard: number;
}

export const TUNES: readonly Tune[] = [
  {
    id: 'yol', name: { tr: 'Yokuş Türküsü (kolay)', en: 'Song of the Hill (easy)' }, makam: 'huseyni', tonic: 146.8, bpm: 96, bar: 8, accents: [0, 4], hard: 0.2,
    phrases: {
      a: '4.2 4.1 5.1 4.2 3.2  4.2 3.1 2.1 1.2 0.2', b: '2.2 3.1 4.1 3.2 2.2  1.2 2.1 1.1 0.4', c: '7.2 7.1 6.1 5.2 4.2  5.2 6.1 5.1 4.4', d: '4.1 5.1 4.1 3.1 2.2 3.2  2.1 1.1 2.1 1.1 0.4',
    }, form: 'ababcdcdab',
  },
  {
    id: 'vapur', name: { tr: 'Son Vapur (orta)', en: 'The Last Ferry (medium)' }, makam: 'hicaz', tonic: 164.8, bpm: 112, bar: 8, accents: [0, 3, 6], hard: 0.55,
    phrases: {
      a: '0.1 1.1 2.1 3.1 4.2 4.2  4.1 5.1 4.1 3.1 2.2 1.2', b: '2.1 3.1 2.1 1.1 2.2 0.2  1.1 2.1 1.1 0.1 0.4', c: '7.2 6.1 5.1 4.2 5.2  6.1 5.1 4.1 3.1 4.4', d: '4.1 3.1 2.1 3.1 2.1 1.1 2.2  1.1 2.1 1.1 0.1 0.4',
    }, form: 'aabbcdcdab',
  },
  {
    id: 'dokuz', name: { tr: 'Dokuz Sekizlik Mahalle (usta)', en: 'Nine-Eight Neighbourhood (master)' }, makam: 'rast', tonic: 146.8, bpm: 138, bar: 9, accents: [0, 2, 4, 6], hard: 0.8,
    phrases: {
      a: '4.1 4.1 5.1 4.1 3.1 2.1 3.1 4.2  2.1 3.1 4.1 3.1 2.1 1.1 2.1 0.2', b: '0.2 2.2 4.2 7.3  6.1 7.1 6.1 5.1 4.1 3.1 4.3', c: '7.1 8.1 7.1 6.1 5.1 4.1 5.1 6.2  5.1 6.1 5.1 4.1 3.1 2.1 3.1 4.2', d: '4.1 3.1 2.1 3.1 2.1 1.1 2.1 1.1 0.1  1.2 2.2 1.2 0.3',
    }, form: 'aabbccddab',
  },
];

export function pitch(t: Tune, degree: number): number {
  const scale = MAKAMS[t.makam], octave = Math.floor(degree / 7);
  return t.tonic * 2 ** (octave + scale[((degree % 7) + 7) % 7]! / 1200);
}

/** Written phrases to notes: the melody with its lanes, a drone, and a hand on the wood of the saz. */
export function score(t: Tune): ActivityNote[] {
  const eighth = 30 / t.bpm, out: ActivityNote[] = [], lead = 2.2;
  let at = 0, last = -1, lane = 0;
  for (const letter of t.form) for (const token of t.phrases[letter]!.trim().split(/\s+/)) {
    const [d, n] = token.split('.') as [string, string], length = Number(n) * eighth, time = lead + at * eighth;
    if (d !== '-') {
      const degree = Number(d), strong = t.accents.includes(at % t.bar), long = Number(n) > 1;
      // Higher notes go right; the same note stays in its lane.
      if (degree !== last) {
        const wish = Math.min(3, Math.floor(degree / 2.1));
        lane = wish === lane ? (lane + (degree > last ? 1 : 3)) % 4 : wish;
      }
      last = degree;
      const play = strong || long || (Math.sin(at * 12.9898 + degree) * 43758.5453 % 1 + 1) % 1 < t.hard;
      out.push({ at: time, pitch: pitch(t, degree), length, voice: 'saz', volume: strong ? 1 : 0.8, lane: play ? lane : undefined });
      if (strong) out.push({ at: time, pitch: t.tonic / 2, length: eighth * 3, voice: 'saz', volume: 0.45 });
    }
    at += Number(n);
  }
  for (let i = 0; i < at; i++) {
    const beat = i % t.bar;
    if (t.accents.includes(beat)) out.push({ at: lead + i * eighth, pitch: beat ? 1 : 0, length: 0.1, voice: 'drum', volume: beat ? 0.4 : 0.5 });
  }
  return out;
}

/** Sum of eighths of a phrase, for the test. */
export function lengthOf(phrase: string): number {
  return phrase.trim().split(/\s+/).reduce((n, p) => n + Number(p.split('.')[1]), 0);
}
