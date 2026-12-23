/**
 * Horon melodies are not songs but cells: two bars of running notes inside a fifth, repeated and turned
 * until the dancers have had enough, then moved higher. A bar of seven counts is 2 + 2 + 3.
 */
import { beatSteps, type Meter, type Tone } from '@kit/music/index.ts';
import type { Rng } from '@contracts';

/** Onsets inside a group, by its length in sixteenths; one count of the dance is two of them. */
const CELLS: Record<number, readonly string[]> = { 4: ['x.x.', 'x.x.', 'x.x.', 'x...', 'xxx.'], 6: ['x.x.x.', 'x.x.x.', 'x.x.x.', 'x...x.', 'x.x...'] };

export function cell(rng: Rng, meter: Meter, low: number, high: number, start: number): Tone[] {
  const onsets: number[] = [];
  const beats = beatSteps(meter);
  for (let bar = 0; bar < 2; bar++) {
    for (const [i, beat] of beats.entries()) {
      // The answer bar ends on a held tone.
      const text = bar === 1 && i === beats.length - 1 ? 'x.....' : rng.pick(CELLS[meter.groups[i]!]!);
      for (let k = 0; k < text.length; k++) if (text[k] === 'x') onsets.push(bar * meter.steps + beat + k);
    }
  }
  let deg = start;
  return onsets.map((s, i) => {
    const next = onsets[i + 1] ?? 2 * meter.steps;
    if (i === onsets.length - 1) deg = low;
    else if (i > 0) deg += Number(rng.weighted({ '1': 3, '-1': 3.4, '0': 1.4, '2': 0.7, '-2': 0.7 }));
    deg = Math.max(low, Math.min(high, deg));
    return { s, len: next - s, deg, v: beats.includes(s % meter.steps) ? 0.92 : 0.66 };
  });
}

/** Changes a few tones of the second bar, so a repeat is never a copy. */
export function turn(rng: Rng, meter: Meter, tones: readonly Tone[], low: number, high: number): Tone[] {
  return tones.map((t, i) => (t.s >= meter.steps && i < tones.length - 1 && rng.chance(0.3) ? { ...t, deg: Math.max(low, Math.min(high, t.deg + rng.pick([-1, 1]))) } : t));
}
