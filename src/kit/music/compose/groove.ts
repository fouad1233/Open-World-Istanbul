/** Drums and hand percussion from written patterns: accents, ghost strokes, fills, small timing errors. */
import type { Stroke } from '../instruments/percussion.ts';
import type { Rng } from '@contracts';
import { METERS, strength, USUL, type UsulId } from '../theory/rhythm.ts';
import type { Section, SongBuilder, Track } from './song.ts';

/** Stroke -> pattern; `x` normal, `X` accent, `o` ghost. Shorter patterns repeat. */
export type DrumPattern = Partial<Record<Stroke, string>>;

const FORCE: Record<string, number> = { X: 1, x: 0.78, o: 0.36 };

export interface GrooveOptions {
  loud?: number;
  loose?: number;
  lag?: number;
  /** First bar to play. */
  from?: number;
  to?: number;
}

export function drums(song: SongBuilder, track: Track, section: Section, pattern: DrumPattern, o: GrooveOptions = {}): void {
  const rng = song.dice(`drums:${section.bar}`);
  const steps = song.plan.meter.steps;
  for (const [stroke, raw] of Object.entries(pattern)) {
    const text = raw.replace(/[ |]/g, '');
    for (let s = (o.from ?? 0) * steps; s < (o.to ?? section.bars) * steps; s++) {
      const force = FORCE[text[s % text.length]!];
      if (!force) continue;
      push(song, track, section, s, stroke as Stroke, force * (o.loud ?? 1), rng, o);
    }
  }
}

function push(song: SongBuilder, track: Track, section: Section, s: number, hit: Stroke, v: number, rng: Rng, o: GrooveOptions): void {
  const t = song.time(section, s) + (o.lag ?? 0) + (rng.next() - 0.5) * 2 * (o.loose ?? 0.004);
  track.notes.push({ t: Math.max(0, t), d: 0.1, p: 0, v: Math.min(1, v * (0.92 + 0.16 * rng.next())), hit });
}

export interface HandSet {
  D: Stroke;
  T: Stroke;
  k: Stroke;
  S?: Stroke;
}

export const HANDS = {
  darbuka: { D: 'dum', T: 'tek', k: 'ka', S: 'slap' },
  bendir: { D: 'bendir', T: 'bendirRim', k: 'bendirRim' },
  davul: { D: 'davul', T: 'stick', k: 'stick' },
  spoons: { D: 'spoon', T: 'spoon', k: 'spoon' },
  def: { D: 'bendir', T: 'jingle', k: 'jingle' },
} satisfies Record<string, HandSet>;

/** Plays an usul; `busy` 0 = bare cycle, 1 = filled with light strokes and rolls. */
export function usul(song: SongBuilder, track: Track, section: Section, id: UsulId, set: HandSet, busy: number, o: GrooveOptions = {}): void {
  const cycle = USUL[id];
  if (METERS[cycle.meter] !== song.plan.meter) throw new Error(`Usul ${id} does not fit ${song.plan.meter.id}`);
  const rng = song.dice(`usul:${id}:${section.kind}:${section.turn}`);
  const steps = song.plan.meter.steps;
  for (let bar = o.from ?? 0; bar < (o.to ?? section.bars); bar++) {
    const level = Math.min(2, Math.max(0, Math.round(busy * 2 + (rng.next() - 0.5) * 0.9 + (bar % 4 === 3 ? 0.4 : 0))));
    const text = cycle.bars[level]!;
    for (let s = 0; s < steps; s++) {
      const ch = text[s] as keyof HandSet | '.';
      if (ch === '.') continue;
      const force = ch === 'k' ? 0.42 : 0.66 + 0.1 * strength(song.plan.meter, s);
      const at = bar * steps + s;
      push(song, track, section, at, set[ch] ?? set.T, force * (o.loud ?? 1), rng, o);
      // Roll into the next beat with alternating fingers.
      if (ch === 'k' && busy > 0.55 && rng.chance(0.16)) push(song, track, section, at + 0.5, set.k, 0.34 * (o.loud ?? 1), rng, o);
    }
    if (bar === section.bars - 1 && busy > 0.3) roll(song, track, section, bar * steps + steps - 4, 4, set, o, rng);
  }
}

/** Crescendo of thirty-seconds. */
export function roll(song: SongBuilder, track: Track, section: Section, at: number, steps: number, set: HandSet, o: GrooveOptions, rng: Rng): void {
  for (let k = 0; k < steps * 2; k++) push(song, track, section, at + k / 2, k % 4 === 0 ? set.T : set.k, (0.35 + (0.4 * k) / (steps * 2)) * (o.loud ?? 1), rng, { ...o, loose: 0.002 });
}

/** Tom and snare fill over the last beats of a section, then a crash on the next downbeat. */
export function fill(song: SongBuilder, track: Track, section: Section, snare: Stroke, crash = true): void {
  const rng = song.dice(`fill:${section.bar}`);
  const { steps } = song.plan.meter;
  const end = section.bars * steps;
  const length = rng.pick([4, 6, 8]);
  const order: Stroke[] = rng.pick([[snare, snare, 'tomHigh', 'tomLow'], ['tomHigh', 'tomHigh', 'tomLow', 'tomLow'], [snare, 'tomHigh', snare, 'tomLow']]);
  for (let k = 0; k < length; k++) {
    if (k % 2 && rng.chance(0.3)) continue;
    push(song, track, section, end - length + k, order[Math.floor((k / length) * order.length)]!, 0.5 + (0.4 * k) / length, rng, {});
  }
  if (crash) push(song, track, section, end, 'crash', 0.75, rng, {});
}
