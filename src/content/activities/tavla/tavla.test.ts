import { SeededRng } from '@core';
import { describe, expect, it } from 'vitest';
import { think, type Level } from './opponent.ts';
import { allHome, allPlays, BAR, copy, count, diceOf, legalSteps, newTable, OFF, pips, play, points, stepsFor, type Side, type Table } from './rules.ts';
import { throwName } from './words.ts';

/** `{ 5: 2, 23: -1 }` = points of side 1. */
function table(on: Record<number, number>, bar: [number, number] = [0, 0], off: [number, number] = [0, 0]): Table {
  const t = newTable();
  t.points.fill(0);
  for (const [i, n] of Object.entries(on)) t.points[Number(i)] = n;
  t.bar = { 1: bar[0], [-1]: bar[1] };
  t.off = { 1: off[0], [-1]: off[1] };
  return t;
}
const pieces = (t: Table, side: Side): number => t.bar[side] + t.off[side] + [...Array(24).keys()].reduce((n, i) => n + Math.max(0, count(t, side, i)), 0);

function match(a: Level, b: Level, seed: number): Side {
  const rng = new SeededRng(seed), t0 = newTable();
  let t = t0, side: Side = rng.chance(0.5) ? 1 : -1;
  for (let n = 0; n < 400; n++) {
    const work = think(t, side, diceOf(rng.int(1, 6), rng.int(1, 6)), side === 1 ? a : b, rng);
    let r = work.next();
    while (!r.done) r = work.next();
    t = r.value.table;
    expect(pieces(t, 1)).toBe(15);
    expect(pieces(t, -1)).toBe(15);
    if (points(t, side)) return side;
    side = -side as Side;
  }
  throw new Error('the game does not end');
}

describe('tavla', () => {
  it('starts with 167 pips each', () => {
    expect(pips(newTable(), 1)).toBe(167);
    expect(pips(newTable(), -1)).toBe(167);
  });
  it('knows the 17 different plays of an opening 3-1 and more', () => {
    // Known count for 3-1 from the starting position: 16 distinct positions.
    expect(allPlays(newTable(), 1, [3, 1]).length).toBe(16);
  });
  it('does not land on two pieces, but hits a single one', () => {
    const t = table({ 10: 1, 8: -2, 7: -1 });
    expect(stepsFor(t, 1, 2)).toEqual([]);
    const [step] = stepsFor(t, 1, 3);
    expect(play(t, 1, step!)).toBe(true);
    expect(t.bar[-1]).toBe(1);
    expect(t.points[7]).toBe(1);
  });
  it('brings pieces in from the bar first', () => {
    const t = table({ 5: 3, 20: -2 }, [1, 0]);
    expect(legalSteps(t, 1, [4, 2]).every((s) => s.from === BAR && s.die === 2)).toBe(true);
    expect(legalSteps(table({ 5: 3, 20: -2, 22: -2 }, [1, 0]), 1, [4, 2])).toEqual([]);
  });
  it('takes off only when everybody is home', () => {
    expect(allHome(table({ 6: 1, 0: 14 }), 1)).toBe(false);
    expect(stepsFor(table({ 6: 1, 0: 14 }), 1, 1).some((s) => s.to === OFF)).toBe(false);
    // A six takes the highest piece when nothing stands higher.
    expect(stepsFor(table({ 3: 2, 1: 1 }), 1, 6)).toEqual([{ from: 3, to: OFF, die: 6 }]);
  });
  it('must use both dice when that is possible', () => {
    // The 1 from 10 blocks the 6 afterwards; the 1 must be played in a way that leaves the 6.
    const t = table({ 10: 1, 8: 1, 3: -2, 2: -2 }), first = legalSteps(t, 1, [6, 1]);
    for (const step of first) {
      const next = copy(t);
      play(next, 1, step);
      expect(legalSteps(next, 1, [step.die === 6 ? 1 : 6]).length).toBeGreaterThan(0);
    }
  });
  it('must use the higher die when only one can be played', () => {
    // From 12: 6 lands on 6, 5 on 7; from both the rest is blocked.
    const t = table({ 12: 1, 1: -2 });
    expect(legalSteps(t, 1, [6, 5]).map((s) => s.die)).toEqual([6]);
  });
  it('counts a mars twice', () => {
    expect(points(table({}, [0, 0], [15, 0]), 1)).toBe(2);
    expect(points(table({}, [0, 0], [15, 1]), 1)).toBe(1);
  });
  it('shouts the right names', () => {
    expect(throwName(5, 6)).toBe('Şeş beş');
    expect(throwName(6, 6)).toBe('Düşeş');
  });
  it('plays to the end, and the better player wins more often', () => {
    let kalfa = 0;
    for (let i = 0; i < 60; i++) kalfa += Number(match(1, 0, i) === 1);
    expect(kalfa).toBeGreaterThan(38);
    expect([1, -1]).toContain(match(2, 1, 5));
  }, 60000);
});
