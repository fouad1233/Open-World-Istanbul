import { SeededRng } from '@core';
import { expect, it } from 'vitest';
import { CARD, prizeOf, scratchCard } from './draw.ts';

it('compares the last figures', () => {
  expect(prizeOf(12345, 12345)).toBe(1000000);
  expect(prizeOf(2345, 12345)).toBe(100000);
  expect(prizeOf(99995, 12345)).toBe(100);
  expect(prizeOf(12340, 12345)).toBe(0);
});
it('has honest cards that keep a little for the house', () => {
  const rng = new SeededRng(9);
  let sum = 0;
  for (let i = 0; i < 20000; i++) {
    const { cells, win } = scratchCard(rng), triples = [...new Set(cells)].filter((c) => cells.filter((x) => x === c).length >= 3);
    expect(triples).toEqual(win ? [win] : []);
    sum += Math.min(win, 5000);
  }
  expect(sum / 20000 / CARD).toBeGreaterThan(0.35);
  expect(sum / 20000 / CARD).toBeLessThan(1);
});
