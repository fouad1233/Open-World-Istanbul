import { expect, it } from 'vitest';
import { Skin } from './interior-skin.ts';
import { cover, halfRadius, plan, type CoverSpec } from './interior-vaults.ts';

const look = { layer: 'plain' } as const;
const SPEC: CoverSpec = {
  s: 10, t: 2, spring: 15, crown: 36, drum: { windows: 24, w: 1, h: 2, sectors: 24 },
  halfDomes: [{ side: 0, windows: 5, exedrae: [{ at: 50, r: 4, end: 'conch', windows: 3 }, { at: 0, r: 3, reach: 10, end: 'flat', windows: 2 }] }], tympana: [{ side: 1, rows: [{ y: 14, n: 3, pitch: 3, w: 1.2, h: 2 }] }],
  ceiling: 10.5, walls: { x: 24, z0: -24, z1: 26 }, domes: [{ x: 18, z: -18, r: 3 }],
  looks: { dome: look, half: look, pendentive: look, arch: look, wall: look, ceiling: look, stripes: look, frame: look },
};

it('the edge of the high part is closed and as wide as the half dome', () => {
  const p = plan(SPEC);
  expect(Math.max(...p.map(([, z]) => z))).toBeCloseTo(12 + 10, 0);
  expect(Math.max(...p.map(([x]) => x))).toBeCloseTo(Math.max(12, halfRadius(SPEC) * Math.sin(50 * Math.PI / 180) + 4), 0);
  for (let i = 0; i < p.length; i++) expect(Math.hypot(p[i]![0] - p[(i + 1) % p.length]![0], p[i]![1] - p[(i + 1) % p.length]![1])).toBeLessThan(21);
});

it('all surfaces look into the hall, all light is finite', () => {
  const k = new Skin();
  cover(k, SPEC);
  const a = k.finish([{ at: [0, 3, 0], power: 10 }]);
  for (const list of [a.position, a.normal, a.uv, a.skin]) expect(list.every(Number.isFinite)).toBe(true);
  let away = 0;
  for (let i = 0; i < a.index.length; i += 3) {
    const [p, q, r] = [0, 1, 2].map((j) => a.index[i + j]! * 3) as [number, number, number], P = a.position, n = a.normal;
    const u = [P[q]! - P[p]!, P[q + 1]! - P[p + 1]!, P[q + 2]! - P[p + 2]!], v = [P[r]! - P[p]!, P[r + 1]! - P[p + 1]!, P[r + 2]! - P[p + 2]!];
    const c = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
    if (Math.hypot(...c) > 1e-4 && c[0]! * n[p]! + c[1]! * n[p + 1]! + c[2]! * n[p + 2]! < 0) away++;
  }
  // Jagged edges of arches may fold a sliver.
  expect(away / (a.index.length / 3)).toBeLessThan(0.005);
  expect(Math.max(...a.position.filter((_, i) => i % 3 === 1))).toBeCloseTo(36, 1);
  expect(a.index.length / 3).toBeLessThan(40_000);
});
