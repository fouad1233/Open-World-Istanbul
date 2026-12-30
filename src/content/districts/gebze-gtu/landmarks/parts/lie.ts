/** Ground under landmarks that reach over a slope: heights of the compiled map in a coarse grid, baked in centimetres
 * from the `y` of the landmark. That `y` is the highest ground of the grid, so nothing hangs in the air: all values are zero or less. */
import type { ModelBuilderApi } from '@contracts';
import HEIGHTS from './heights.json' with { type: 'json' };

/** Height of the ground at a point of the landmark, between the four nearest values. */
export function lie(of: keyof typeof HEIGHTS): (x: number, z: number) => number {
  const g = HEIGHTS[of], rows = g.y.length / g.columns, cell = (v: number, n: number): readonly [number, number] => (n < 2 ? [0, 0] : [Math.min(n - 2, Math.max(0, Math.floor(v))), Math.min(1, Math.max(0, v - Math.min(n - 2, Math.max(0, Math.floor(v)))))]);
  return (x, z) => {
    const [i, s] = cell((x - g.x) / g.dx, g.columns), [j, t] = cell((z - g.z) / g.dz, rows), at = (a: number, c: number): number => g.y[Math.min(rows - 1, c) * g.columns + Math.min(g.columns - 1, a)]!;
    return ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t) / 100;
  };
}

/** Everything drawn in `fn` stands on the ground at x, z. */
export const standing = (b: ModelBuilderApi, y: (x: number, z: number) => number, x: number, z: number, fn: () => void): void => void b.at(0, y(x, z), 0, fn);
