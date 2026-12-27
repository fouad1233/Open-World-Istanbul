import { describe, expect, it } from 'vitest';
import { dustOf, Ranking, strengthOf } from './shaft-math.ts';

describe('light in the air', () => {
  it('is there in low sun and gone at noon', () => {
    const at = (height: number): number => strengthOf(3.5, 1.1e-4, 0, dustOf(1.1e-4, 0, height), height);
    expect(at(0.3)).toBeGreaterThan(0.03);
    expect(at(0.95)).toBeLessThan(0.01);
  });

  it('keeps the best lamps and fades the last one', () => {
    const r = new Ranking<string>(2);
    for (const [name, score] of [['c', 9], ['a', 30], ['d', 1], ['b', 10]] as const) r.offer(name, score);
    expect(r.count).toBe(2);
    expect(r.items.slice(0, 2)).toEqual(['a', 'b']);
    expect(r.share(0)).toBe(1);
    expect(r.share(1)).toBeCloseTo(1 / 3);
  });

  it('shows all lamps in full when there are few', () => {
    const r = new Ranking<string>(4);
    r.offer('a', 5);
    expect([r.count, r.share(0)]).toEqual([1, 1]);
  });
});
