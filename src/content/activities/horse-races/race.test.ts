import { SeededRng } from '@core';
import { expect, it } from 'vitest';
import { chancesOf, field, Race } from './race.ts';

it('pays odds that fit the races', () => {
  const rng = new SeededRng(11);
  let games = 0, back = 0, favourite = 0;
  for (let n = 0; n < 500; n++) {
    const horses = field(rng), race = new Race(horses, rng), best = horses.reduce((b, h, i) => (h.odds < horses[b]!.odds ? i : b), 0);
    while (!race.over) race.update(1 / 20);
    expect(new Set(race.order).size).toBe(7);
    games++;
    favourite += Number(race.order[0] === best);
    if (race.order[0] === best) back += horses[best]!.odds;
    expect(chancesOf(horses).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
  }
  expect(favourite / games).toBeGreaterThan(0.2);
  // Nobody gets rich by always backing the favourite, nobody is robbed either.
  expect(back / games).toBeGreaterThan(0.6);
  expect(back / games).toBeLessThan(1.1);
}, 30000);
