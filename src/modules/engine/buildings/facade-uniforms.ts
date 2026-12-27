import { uniform } from 'three/tsl';

/** Written once per frame by `index.ts`, read by every building material. */
export const facadeUniforms = {
  /** Share of rooms with light: homes, offices, shops. */
  homes: uniform(0),
  offices: uniform(0),
  shops: uniform(0),
  /** Changes every evening, so other windows are lit each night. */
  evening: uniform(0),
  /** Metres within which balconies, air conditioners and window bars are real. */
  relief: uniform(170),
  /** Share of the distances in `far/pack.ts` at which houses are left out. */
  farReach: uniform(1),
};

/** Lit rooms over the day, `hour` 0..24. */
export function litShares(hour: number): { homes: number; offices: number; shops: number } {
  const curve = (points: ReadonlyArray<readonly [number, number]>): number => {
    let k = 1;
    while (k < points.length - 1 && hour > points[k][0]) k++;
    const [a, va] = points[k - 1], [b, vb] = points[k];
    return va + (vb - va) * Math.min(1, Math.max(0, (hour - a) / (b - a)));
  };
  return {
    homes: curve([[0, 0.3], [1.5, 0.1], [4, 0.05], [6, 0.18], [7.5, 0.3], [9, 0.05], [16, 0.08], [18.5, 0.5], [21, 0.6], [23, 0.45], [24, 0.3]]),
    offices: curve([[0, 0.08], [6, 0.08], [8.5, 0.5], [18, 0.62], [20, 0.35], [22, 0.14], [24, 0.08]]),
    shops: curve([[0, 0.16], [6, 0.08], [9, 0.55], [17, 0.75], [19, 0.96], [22, 0.85], [23.5, 0.25], [24, 0.16]]),
  };
}
