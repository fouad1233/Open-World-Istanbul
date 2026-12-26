import { expect, it } from 'vitest';
import { streakOf } from './lamp-mirrors.ts';

it('a lamp is mirrored between the eye and its foot, stronger at a flat angle', () => {
  const near = streakOf(8, 1.7, 5)!, far = streakOf(40, 1.7, 5)!;
  expect(near.middle).toBeCloseTo(1.7 / 6.7);
  expect(near.near).toBeLessThan(near.middle);
  expect(near.far).toBeLessThan(1);
  expect(far.mirror).toBeGreaterThan(near.mirror * 2);
  expect(streakOf(8, -3, 5)).toBeNull();
  expect(streakOf(400, 1.7, 5)).toBeNull();
});
