import { describe, expect, it } from 'vitest';
import { SeededRng } from '@core';
import { nearFirst } from './near-first.ts';

describe('plants near the camera first', () => {
  it('keeps every plant exactly once', () => {
    const rng = new SeededRng('plants'), n = 1700, list = new Float32Array(2600 * 4);
    for (let i = 0; i < n; i++) list.set([rng.range(-150, 150), rng.range(0, 9), rng.range(-150, 150), i], i * 4);
    const before = new Map(Array.from({ length: n }, (_, i) => [i, [...list.subarray(i * 4, i * 4 + 3)]]));
    nearFirst(list, n, 12.3, -7.9, 100);
    const codes = Array.from({ length: n }, (_, i) => list[i * 4 + 3]!);
    expect(new Set(codes).size).toBe(n);
    codes.forEach((code, i) => expect([...list.subarray(i * 4, i * 4 + 3)]).toEqual(before.get(code)));
    const far = codes.map((_, i) => Math.hypot(list[i * 4]! - 12.3, list[i * 4 + 2]! + 7.9));
    for (let i = 1; i < n; i++) expect(Math.min(far[i]!, 100)).toBeGreaterThan(Math.min(far[i - 1]!, 100) - 100 / 24 - 1e-3);
  });
});
