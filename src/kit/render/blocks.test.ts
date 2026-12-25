import { describe, expect, it } from 'vitest';
import { splitIndex } from './blocks.ts';

describe('splitIndex', () => {
  // Two triangles 100 m apart, one more beside the first.
  const p = [0, 0, 0, 4, 0, 0, 0, 3, 4, 100, 0, 0, 104, 0, 0, 100, 0, 4], index = new Uint16Array([0, 1, 2, 3, 4, 5, 2, 1, 0]);
  it('keeps every triangle once, in its own order of corners', () => {
    const blocks = splitIndex(p, index, 50);
    expect(blocks.map((b) => [...b.index])).toEqual([[0, 1, 2, 2, 1, 0], [3, 4, 5]]);
  });
  it('puts what hangs over the edge of an area into the next square', () => {
    expect(splitIndex(p, index, 50, { x: 10, z: 10, count: 1 })).toHaveLength(1);
  });
  it('gives spheres that hold all corners', () => {
    for (const { index: own, center, radius } of splitIndex(p, index, 50)) for (const v of own) expect(Math.hypot(p[v * 3]! - center[0], p[v * 3 + 1]! - center[1], p[v * 3 + 2]! - center[2])).toBeLessThanOrEqual(radius + 1e-6);
  });
});
