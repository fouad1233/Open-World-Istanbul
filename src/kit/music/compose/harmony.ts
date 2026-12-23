/** Bass lines and chords: voicings that move as little as possible, patterns for hands and plectrums. */
import { chordTones, enrich, type ChordSymbol } from '../theory/makam.ts';
import { beatSteps } from '../theory/rhythm.ts';
import type { Section, SongBuilder, Track } from './song.ts';

/** Notes of a chord around `centre`, close to the voicing before. */
export function voice(root: number, chord: ChordSymbol, centre: number, before: readonly number[], count = 3): number[] {
  let tones = chordTones(chord[1]).map((x) => (root + chord[0] + x) % 12);
  // Rich chords leave their root to the bass.
  if (tones.length > count) tones = tones.slice(tones.length - count);
  let best: number[] = [];
  let bestCost = Infinity;
  for (let low = centre - 7; low <= centre + 3; low++) {
    if (!tones.includes(low % 12)) continue;
    const v: number[] = [];
    for (let p = low; v.length < Math.min(count, tones.length) && p < low + 24; p++) if (tones.includes(p % 12) && !v.some((q) => q % 12 === p % 12)) v.push(p);
    const mean = v.reduce((a, b) => a + b, 0) / v.length;
    const cost = before.length ? v.reduce((a, p) => a + Math.min(...before.map((q) => Math.abs(p - q))), 0) + Math.abs(mean - centre) * 0.4 : Math.abs(mean - centre);
    if (cost < bestCost) {
      best = v;
      bestCost = cost;
    }
  }
  return best;
}

export interface ChordOptions {
  /** `x` strike, `X` accent, `-` hold on; `.` silence. Repeats every bar. */
  pattern: string;
  centre: number;
  count?: number;
  /** Seconds between the strings of a strum; negative = upstroke first. */
  strum?: number;
  /** Seventh and ninth chords. */
  rich?: boolean;
  loud?: number;
  lag?: number;
  loose?: number;
  from?: number;
  to?: number;
}

export function chords(song: SongBuilder, track: Track, section: Section, o: ChordOptions): void {
  const { plan } = song;
  const rng = song.dice(`chords:${track.instrument}:${section.bar}`);
  const text = o.pattern.replace(/[ |]/g, '');
  let before: number[] = [];
  for (let bar = o.from ?? 0; bar < (o.to ?? section.bars); bar++) {
    const plain = song.chord(section, bar);
    before = voice(song.key(section), o.rich ? enrich(plan.makam, plain) : plain, o.centre, before, o.count ?? 3);
    for (let s = 0; s < plan.meter.steps; s++) {
      const ch = text[(bar * plan.meter.steps + s) % text.length];
      if (ch !== 'x' && ch !== 'X') continue;
      let len = 1;
      while (s + len < plan.meter.steps && text[(bar * plan.meter.steps + s + len) % text.length] === '-') len++;
      const start = song.time(section, bar * plan.meter.steps + s);
      const end = song.time(section, bar * plan.meter.steps + s + len);
      const v = (ch === 'X' ? 0.86 : 0.66) * (o.loud ?? 1) * (0.94 + 0.12 * rng.next());
      const down = (o.strum ?? 0) >= 0 && s % 4 !== 2;
      for (const [k, p] of before.entries()) {
        const order = down ? k : before.length - 1 - k;
        const late = order * Math.abs(o.strum ?? 0) + (o.lag ?? 0) + (rng.next() - 0.5) * (o.loose ?? 0.004) * 2;
        track.notes.push({ t: Math.max(0, start + late), d: Math.max(0.04, end - start - late), p, v });
      }
    }
  }
}

/** Broken chords: `order` lists chord tones, 0 = lowest; numbers beyond the chord climb into the next octave. */
export function arpeggio(song: SongBuilder, track: Track, section: Section, o: { order: readonly number[]; every: number; centre: number; count?: number; rich?: boolean; loud?: number; length?: number; from?: number; to?: number }): void {
  const { plan } = song;
  let before: number[] = [];
  let k = 0;
  for (let bar = o.from ?? 0; bar < (o.to ?? section.bars); bar++) {
    const plain = song.chord(section, bar);
    before = voice(song.key(section), o.rich ? enrich(plan.makam, plain) : plain, o.centre, before, o.count ?? 3);
    for (let s = 0; s < plan.meter.steps; s += o.every, k++) {
      const n = o.order[k % o.order.length]!;
      if (n < 0) continue;
      const p = before[n % before.length]! + 12 * Math.floor(n / before.length);
      const at = song.time(section, bar * plan.meter.steps + s);
      track.notes.push({ t: at, d: song.step * o.every * (o.length ?? 0.9), p, v: (s === 0 ? 0.78 : 0.6) * (o.loud ?? 1) });
    }
  }
}

/** Bass letters: `r` root, `o` octave, `f` fifth, `s` flat seventh below, `a` approach to the next root, `x` muted root, `-` hold. */
export function bass(song: SongBuilder, track: Track, section: Section, o: { patterns: readonly string[]; low: number; loud?: number; loose?: number; lag?: number; from?: number; to?: number; short?: number }): void {
  const { plan } = song;
  const rng = song.dice(`bass:${section.kind}:${section.turn}`);
  const steps = plan.meter.steps;
  const root = (chord: ChordSymbol): number => {
    const p = song.key(section) + chord[0];
    return o.low + ((((p - o.low) % 12) + 12) % 12);
  };
  const beats = beatSteps(plan.meter);
  for (let bar = o.from ?? 0; bar < (o.to ?? section.bars); bar++) {
    const text = o.patterns[bar % o.patterns.length]!.replace(/[ |]/g, '');
    const chord = song.chord(section, bar);
    const here = root(chord);
    const next = root(song.chord(section, bar + 1));
    const fifth = here + (chord[1] === 'dim' ? 6 : 7);
    for (let s = 0; s < steps; s++) {
      const ch = text[s % text.length]!;
      const p = { r: here, x: here, o: here + 12, f: fifth > o.low + 13 ? fifth - 12 : fifth, s: here - 2, a: approach(here, next, plan.tonic + section.lift, plan.makam.tempered) }[ch];
      if (p === undefined) continue;
      let len = 1;
      while (s + len < steps && text[(s + len) % text.length] === '-') len++;
      const at = song.time(section, bar * steps + s) + (o.lag ?? 0) + (rng.next() - 0.5) * 2 * (o.loose ?? 0.004);
      const v = (ch === 'x' ? 0.4 : beats.includes(s) ? 0.86 : 0.72) * (o.loud ?? 1) * (0.95 + 0.1 * rng.next());
      track.notes.push({ t: Math.max(0, at), d: song.step * (ch === 'x' ? 0.4 : len * (o.short ?? 0.92)), p, v });
    }
  }
}

/** Scale tone one step away from the coming root, from the side the line comes from. */
function approach(here: number, next: number, tonic: number, scale: readonly number[]): number {
  const dir = next > here || (next === here && scale.includes(10)) ? -1 : 1;
  for (let d = 1; d <= 2; d++) if (scale.includes((((next + dir * d - tonic) % 12) + 12) % 12)) return next + dir * d;
  return next + dir;
}
