import { expect, it } from 'vitest';
import type { BuildingPlan } from '@kit/facade/index.ts';
import { buildCanopy, canopyHeight } from './canopy.ts';
import { Soup } from './soup.ts';

const plan = (side: number, eaves: number, foot = -0.5): BuildingPlan => ({
  spec: { seed: 1, parapet: 0.6, trim: 0xffffff, roof: { pitch: 0 } }, base: 0, foot, eaves, plates: [], runs: [],
  rings: [{ x: [0, side, side, 0], z: [0, 0, side, side], hole: false }],
} as unknown as BuildingPlan);

it('has a top, a ceiling that faces down and nothing on the roof', () => {
  const s = new Soup();
  buildCanopy(s, plan(8, 4.5));
  const { positions: p, normals: n } = s.done()!;
  let ceiling = 0, above = 0;
  const idx = s.done()!.indices;
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c] = [idx[t]! * 3, idx[t + 1]! * 3, idx[t + 2]! * 3];
    if (n[a + 1]! < -0.9 && Math.abs(p[a + 1]! - 4.05) < 1e-4) ceiling += Math.abs((p[b]! - p[a]!) * (p[c + 2]! - p[a + 2]!) - (p[c]! - p[a]!) * (p[b + 2]! - p[a + 2]!)) / 2;
  }
  for (let k = 1; k < p.length; k += 3) if (p[k]! > 4.5 + 1e-4) above++;
  expect(ceiling).toBeGreaterThan(64);
  expect(above).toBe(0);
});

it('keeps small canopies low and leaves large and lifted ones as mapped', () => {
  expect(canopyHeight(plan(8, 12))).toBe(5.5);
  expect(canopyHeight(plan(40, 12))).toBe(12);
  expect(canopyHeight(plan(8, 12, 9))).toBe(12);
});
