import { expect, test } from 'vitest';
import { Shading } from '../particles/shading.ts';
import { Decals } from './decals.ts';
import { Skids } from './skids.ts';

test('segments of one wheel join edge to edge, jumps start a new mark', () => {
  const skids = new Skids(new Shading(), 64);
  for (let i = 0; i <= 40; i++) skids.add(1, { x: i * 0.1, y: 0, z: Math.sin(i * 0.05) }, 0.2, 0.8, i / 60);
  const n = skids.count;
  expect(n).toBeGreaterThan(8);
  expect(n).toBeLessThan(14);
  for (let i = 1; i < n; i++) {
    const before = skids.segment(i - 1), now = skids.segment(i);
    // Ends of the last segment (columns C, D) are the start of this one (columns A, B).
    expect(now.slice(0, 3)).toEqual(before.slice(8, 11));
    expect(now.slice(4, 7)).toEqual(before.slice(12, 15));
  }
  skids.add(1, { x: 50, y: 0, z: 0 }, 0.2, 0.8, 1);
  skids.add(1, { x: 50.2, y: 0, z: 0 }, 0.2, 0.8, 1.02);
  expect(skids.segment(n)[0]).toBeCloseTo(50);
});

test('decals reuse the oldest place and do not pile up on one spot', () => {
  const decals = new Decals(new Shading(), 8, () => 0.5), up = { x: 0, y: 1, z: 0 };
  for (let i = 0; i < 20; i++) decals.add('oil', { x: 0.01 * i, y: 0, z: 0 }, up, 1, i);
  expect(decals.count).toBe(1);
  for (let i = 0; i < 20; i++) decals.add('bullet', { x: i, y: 1, z: 0 }, up, undefined, 20);
  expect(decals.count).toBe(8);
});
