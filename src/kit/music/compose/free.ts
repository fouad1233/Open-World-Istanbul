/**
 * Free rhythm: taksim, uzun hava, gazel. No metre; phrases that circle a resting tone, hold it and breathe.
 * The result is ordinary tones with fractional positions, so `perform` plays them like any melody.
 */
import type { Rng } from '@contracts';
import type { Makam } from '../theory/makam.ts';
import type { Tone } from './melody.ts';

export interface FreeOptions {
  makam: Makam;
  /** Length in sixteenths; the last phrase ends inside it. */
  steps: number;
  /** Resting degree of each phrase; the path of the whole piece. The last should be 0 (or 7). */
  goals: readonly number[];
  /** 0 calm .. 1 flowing: how many notes a phrase has. */
  flow?: number;
}

export function composeFree(rng: Rng, o: FreeOptions): Tone[] {
  const out: Tone[] = [];
  const span = o.steps / o.goals.length;
  let deg = o.goals[0]!;
  for (const [i, goal] of o.goals.entries()) {
    const raw: Array<{ len: number; deg: number }> = [];
    // Climb or fall towards the goal by steps, turning round single tones on the way.
    const count = rng.int(6, 9) + Math.round((o.flow ?? 0.5) * 8);
    // A phrase announces itself: a held tone near where the last one ended.
    raw.push({ len: rng.range(3, 6), deg });
    for (let k = 1; k < count; k++) {
      const left = count - k;
      const away = goal - deg;
      if (Math.abs(away) >= left) deg += Math.sign(away);
      else deg += Number(rng.weighted({ '1': away > 0 ? 4 : 2.5, '-1': away < 0 ? 4 : 2.5, '0': 0.6, '2': 0.5, '-2': 0.5 }));
      deg = Math.max(goal - 4, Math.min(goal + 4, deg));
      raw.push({ len: rng.pick([0.7, 0.8, 1, 1, 1.3, 1.6, 2, 3.5]), deg });
    }
    const cadences = o.makam.cadences;
    const formula = goal % 7 === 0 ? rng.pick(cadences).map((d) => goal + d) : [goal + 2, goal + 1, goal];
    for (const d of formula.slice(0, -1)) raw.push({ len: rng.range(1, 1.8), deg: d });
    deg = goal;
    raw.push({ len: rng.range(7, 11), deg });
    // Stretch the phrase into its share of time and leave a breath at the end.
    const sum = raw.reduce((a, t) => a + t.len, 0);
    const scale = (span * rng.range(0.82, 0.9)) / sum;
    let s = i * span + (i ? rng.range(0, 1) : 0);
    for (const [k, t] of raw.entries()) {
      const len = t.len * scale;
      out.push({ s, len: Math.max(0.6, len), deg: t.deg, v: k === raw.length - 1 ? 0.72 : 0.6 + 0.22 * rng.next() });
      s += len;
    }
  }
  return out;
}
