import { SeededRng } from '@core';
import { expect, it } from 'vitest';
import { Bout } from './bout.ts';

const fight = (force: number, rate: (b: Bout) => number): string | null => {
  const rng = new SeededRng(6), b = new Bout(force, () => rng.next());
  let due = 0;
  for (let i = 0; i < 60 * 90 && !b.winner; i++) {
    const press = (due += rate(b) / 60) >= 1;
    if (press) due -= 1;
    b.update(1 / 60, press);
  }
  return b.winner;
};

it('is lost by sleeping and won by working', () => {
  expect(fight(0.8, () => 0)).toBe('rival');
  expect(fight(0.8, () => 5.5)).toBe('player');
});
it('needs a head for the blacksmith: wild hammering is not enough', () => {
  expect(fight(1.22, () => 3)).toBe('rival');
  expect(fight(1.22, (b) => (b.burst ? 9 : 4.5))).toBe('player');
});
