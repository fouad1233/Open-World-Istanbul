import { describe, expect, it } from 'vitest';
import { comb, sunflower } from './soft-edge.ts';

describe('places of the looks', () => {
  it('has no gap a pole could slip through', () => {
    for (const n of [6, 9]) for (const axis of [0, 1] as const) {
      const at = comb(n).map((p) => p[axis]).sort((a, b) => a - b);
      for (let i = 1; i < n; i++) expect(at[i]! - at[i - 1]!).toBeCloseTo(2 / n);
    }
  });

  it('spreads evenly over the disc, with its middle in the middle', () => {
    for (const n of [9, 12, 16]) {
      const points = sunflower(n);
      for (const axis of [0, 1] as const) expect(Math.abs(points.reduce((s, p) => s + p[axis], 0) / n)).toBeLessThan(0.08);
      for (const [x, y] of points) expect(Math.hypot(x, y)).toBeLessThan(1);
    }
  });
});
