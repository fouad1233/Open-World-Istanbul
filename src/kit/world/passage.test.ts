import { describe, expect, it } from 'vitest';
import { areaOf, carve, openSides, spansIn, stripOf, without, type FlaggedRing } from './passage.ts';

/** 20 x 10 m, counter-clockwise on a map (z grows to the south). */
const house: FlaggedRing = { x: [0, 20, 20, 0], z: [10, 10, 0, 0], flags: [1, 2, 0, 4] };
const across = stripOf([12, -5, 12, 15], 2, 3);

describe('streets through houses', () => {
  it('finds the part of a way inside an outline', () => {
    expect(spansIn([house], -5, 5, 30, 5)).toEqual([[5, 25]]);
    expect(spansIn([house], -5, 12, 30, 12)).toEqual([]);
    expect(without([[0, 10]], [[2, 3], [8, 12]])).toEqual([[0, 2], [3, 8]]);
  });
  it('divides a house into passage and rest without losing ground', () => {
    const sum = (rings: FlaggedRing[]): number => rings.reduce((a, r) => a + areaOf(r), 0), inside = carve([house], across, 'inside', 16), outside = carve([house], across, 'outside', 1);
    expect(areaOf(house)).toBe(200);
    expect(sum(inside)).toBeCloseTo(50, 3);
    expect(sum(outside)).toBeCloseTo(150, 3);
    expect(outside).toHaveLength(2);
    // The wall towards the street is new, the others keep what they are.
    expect(new Set(outside.flatMap((r) => r.flags))).toEqual(new Set([1, 2, 0, 4]));
  });
  it('sets a house back that reaches into a street', () => {
    const [left] = carve([house], stripOf([-10, 9, 30, 9], 3, 3), 'outside', 1);
    expect(areaOf(left!)).toBeCloseTo(120, 3);
    expect(Math.max(...left!.z)).toBeCloseTo(6, 3);
  });
  it('opens both walls where the street goes through', () => {
    const [ring] = openSides([house], [across], 16, 2), open = ring!.flags.flatMap((f, i) => (f & 16 ? [Math.hypot(ring!.x[(i + 1) % 8]! - ring!.x[i]!, ring!.z[(i + 1) % 8]! - ring!.z[i]!)] : []));
    expect(ring!.x).toHaveLength(8);
    expect(open).toEqual([5, 5]);
    expect(areaOf(ring!)).toBe(200);
  });
  it('follows a bend with walls at an even distance', () => {
    const { x, z, half } = stripOf([0, 0, 20, 0, 20, 20], 3, 3);
    expect(half).toBe(3);
    // Left of a way to the east is north, and the corner is mitred.
    expect([x[1], z[1]]).toEqual([expect.closeTo(23, 5), expect.closeTo(-3, 5)]);
    expect([x[4], z[4]]).toEqual([expect.closeTo(17, 5), expect.closeTo(3, 5)]);
  });
});
