import { expect, it } from 'vitest';
import type { Vec2 } from '@contracts';
import { slice } from './region.ts';

const area = ([a, b, c]: readonly [Vec2, Vec2, Vec2]): number => ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / 2;

/** A side window: slanted front, round rear, so that many cells of the grid are triangles. */
const pane: Vec2[] = [[0, 0], [2.3, 0], [2.6, 0.25], [2.5, 0.6], [2.1, 0.8], [0.9, 0.8]];

it.each([['counter-clockwise', pane], ['clockwise', [...pane].reverse()]])('cuts a %s outline into triangles that all face the same way and leave no hole', (_, region) => {
  let sum = 0, wrong = 0, triangles = 0;
  slice(region, [0.4, 0.8, 1.2, 1.6, 2, 2.4], [0.2, 0.4, 0.6], (p, t) => {
    for (let i = 0; i < t.length; i += 3) {
      const one = area([p[t[i]!]!, p[t[i + 1]!]!, p[t[i + 2]!]!]);
      triangles++;
      sum += one;
      if (one < -1e-9) wrong++;
    }
  });
  expect(triangles).toBeGreaterThan(20);
  expect(wrong).toBe(0);
  expect(sum).toBeCloseTo(1.605, 6);
});
