import type { ActivityNote } from '@contracts/ext/activities.ts';

/** Four figures of the dance over two bars of 4/4 in quarters: lane or -1. Left, down, up (kick), right. */
export const STEPS: ReadonlyArray<readonly number[]> = [
  [3, -1, 3, -1, 0, -1, 2, -1], [3, 3, 0, -1, 3, 3, 0, 2], [3, 0, 3, 2, 0, 3, 0, 2], [1, 1, 3, 2, 1, 1, 0, 2],
];
/** Hüseyni on d'': cents. */
const SCALE = [0, 160, 300, 500, 700, 890, 1000, 1200, 1360];
/** Eighths; eight per bar. Our own tune: call, answer, high call, close. */
const PHRASES = [
  [4, 4, 5, 4, 3, 4, 3, 2, 3, 3, 4, 3, 2, 1, 0, 0], [0, 1, 2, 3, 2, 1, 2, 2, 1, 2, 1, 0, 1, 0, 0, 0],
  [7, 7, 8, 7, 6, 5, 6, 6, 5, 6, 5, 4, 3, 4, 4, 4], [4, 3, 4, 5, 4, 3, 2, 3, 2, 1, 2, 1, 0, 0, 0, 0],
];
const FORM = [0, 1, 0, 1, 2, 3, 2, 3, 0, 1, 2, 3, 2, 3];

/** Davul and zurna; every round is a little faster, as at every wedding. */
export function score(): ActivityNote[] {
  const out: ActivityNote[] = [];
  let at = 2.4;
  for (const [round, p] of FORM.entries()) {
    const eighth = 30 / (104 + round * 3.4), steps = STEPS[Math.min(3, Math.floor(round / 3.5))]!, phrase = PHRASES[p]!;
    for (let i = 0; i < 16;) {
      let n = 1;
      while (i + n < 16 && phrase[i + n] === phrase[i] && n < 3) n++;
      out.push({ at: at + i * eighth, pitch: 587 * 2 ** (SCALE[phrase[i]!]! / 1200), length: n * eighth, voice: 'zurna' });
      i += n;
    }
    for (let i = 0; i < 16; i++) {
      const beat = i % 8;
      // Big stick on one, four and a half and five, the thin one in between.
      if (beat === 0 || beat === 3 || beat === 4) out.push({ at: at + i * eighth, pitch: 0, length: 0.2, voice: 'drum', volume: beat === 3 ? 0.7 : 1 });
      else out.push({ at: at + i * eighth, pitch: 1, length: 0.1, voice: 'drum', volume: beat % 2 ? 0.35 : 0.6 });
      const lane = i % 2 ? -1 : steps[i / 2]!;
      if (lane >= 0) out.push({ at: at + i * eighth, pitch: 0, length: 0.1, voice: 'drum', volume: 0.001, lane });
    }
    at += 16 * eighth;
  }
  return out;
}
