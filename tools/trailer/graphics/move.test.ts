import { describe, expect, it } from 'vitest';
// @ts-expect-error: a plain script of the pages, no types
import { both, into, out, ramp, smooth, spring, track, travel } from './move.js';

const steps = Array.from({ length: 101 }, (_, i) => i / 100);

describe('movement', () => {
  it('begins at 0, ends at 1 and never turns back', () => {
    for (const ease of [smooth, out, into, both]) {
      expect(ease(0)).toBeCloseTo(0, 9);
      expect(ease(1)).toBeCloseTo(1, 9);
      steps.slice(1).forEach((x, i) => expect(ease(x)).toBeGreaterThanOrEqual(ease(steps[i])));
    }
    expect([ramp(0, 1, 2), ramp(1.5, 1, 2), ramp(9, 1, 2)]).toEqual([0, 0.5, 1]);
  });

  it('a spring goes past its mark and comes to rest there', () => {
    expect(Math.max(...steps.map((t) => spring(t)))).toBeGreaterThan(1);
    expect(spring(3)).toBeCloseTo(1, 6);
  });

  it('a way is fastest on the beat', () => {
    const speed = (t: number) => travel(t + 0.005, 2) - travel(t - 0.005, 2), all = steps.map((x) => 1.5 + x);
    expect(all.reduce((a, b) => (speed(b) > speed(a) ? b : a))).toBeCloseTo(2, 1);
    [[1, 0], [2, 0.5], [3, 1]].forEach(([t, k]) => expect(travel(t, 2)).toBeCloseTo(k, 9));
  });

  it('passes every key and stays between its neighbours', () => {
    const keys = [[0, 11, 90], [2, 9.6, 47], [3.2, 7, 30], [4, 5.1, 30]];
    for (const [t, ...values] of keys) track(keys, t).forEach((v: number, j: number) => expect(v).toBeCloseTo(values[j], 9));
    for (let t = 0; t <= 4; t += 0.02) {
      const i = Math.max(0, Math.min(2, keys.findLastIndex((k) => k[0] <= t)));
      track(keys, t).forEach((v: number, j: number) => {
        expect(v).toBeLessThanOrEqual(Math.max(keys[i][j + 1], keys[i + 1][j + 1]) + 1e-9);
        expect(v).toBeGreaterThanOrEqual(Math.min(keys[i][j + 1], keys[i + 1][j + 1]) - 1e-9);
      });
    }
    expect(track(keys, 99)).toEqual(track(keys, 4));
  });
});
