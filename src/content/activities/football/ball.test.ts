import { SeededRng } from '@core';
import { expect, it } from 'vitest';
import { aimError, KeepUp, saves } from './ball.ts';

const run = (press: (g: KeepUp) => boolean): number => {
  const rng = new SeededRng(4), g = new KeepUp(() => rng.next());
  for (let i = 0; i < 60 * 40 && !g.down; i++) g.update(1 / 60, Math.sign(g.x) * Math.min(1, Math.abs(g.x) * 3), press(g));
  return g.count;
};

it('stays up with timing and falls without', () => {
  expect(run((g) => g.good && g.y < 0.52)).toBeGreaterThan(20);
  expect(run(() => false)).toBe(0);
});
it('punishes brute force and lets the keeper reach only what is near', () => {
  expect(aimError(0.7)).toBeLessThan(aimError(1));
  expect(saves(1.8, { x: 1.9, y: 0.5 }, 0.6)).toBe(true);
  expect(saves(-1.8, { x: 1.9, y: 0.5 }, 0.6)).toBe(false);
  expect(saves(1.8, { x: 1.9, y: 1.95 }, 0.6)).toBe(false);
});
