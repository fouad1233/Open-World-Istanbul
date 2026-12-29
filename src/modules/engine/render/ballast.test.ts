import { describe, expect, it } from 'vitest';
import { roundsFor } from './ballast.ts';

/** Milliseconds of the longest ballast in a hundred pictures: `each` per round in truth, `told` what the clock makes of it; answers come three pictures late. */
function longest(each: number, told: (ms: number) => number, ordering: (n: number) => number): { most: number; last: number } {
  const poured = [256, 256, 256];
  let most = 0;
  for (let n = 0; n < 100; n++) {
    const rounds = poured[n]!, ms = rounds * each;
    most = Math.max(most, ms);
    poured.push(roundsFor(told(ms) / rounds, rounds, ordering(n), Math.max(17, ms + 15)));
  }
  return { most, last: poured.at(-1)! * each };
}

describe('ballast', () => {
  // Milliseconds per round: an M1, a card with a sixth of its speed, one with thirty times as much.
  const cards = [0.0027, 0.016, 0.00009];

  it('outlasts the ordering of a picture on every card', () => {
    for (const each of cards.slice(0, 2)) {
      const { most, last } = longest(each, (ms) => ms, () => 6);
      expect(last).toBeGreaterThan(14);
      expect(most).toBeLessThan(20);
    }
    expect(longest(cards[2]!, (ms) => ms, () => 6).last).toBeGreaterThan(8);
  });

  it('never comes near the seconds after which a card is taken for hung', () => {
    // A clock that always says nothing, one that counts in tenths of milliseconds, and orderings in which shaders are built.
    for (const each of cards) {
      expect(longest(each, () => 0, () => 6).most, `silent, ${each}`).toBeLessThan(500);
      expect(longest(each, (ms) => Math.floor(ms * 10) / 10, () => 6).most, `coarse, ${each}`).toBeLessThan(100);
      expect(longest(each, (ms) => ms, (n) => (n % 9 ? 6 : 3000)).most, `building, ${each}`).toBeLessThan(60);
    }
  });
});
