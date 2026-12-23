import { expect, it } from 'vitest';
import { pondGeometry } from './ponds.ts';

it('covers a pond without its island, facing up at its own level', () => {
  const square = (a: number, b: number): number[] => [a, a, b, a, b, b, a, b];
  const outline = square(10, 50), island = square(20, 30);
  const g = pondGeometry({ count: 1, polyStart: Uint32Array.of(0, 2), ringStart: Uint32Array.of(0, 4, 8), xz: Float32Array.from([...outline, ...island]), level: Float32Array.of(84) })!;
  const p = g.getAttribute('position'), index = g.getIndex()!;
  let area = 0;
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => index.getX(i + k)) as [number, number, number];
    // y of the cross product: positive looks up.
    const up = (p.getZ(b) - p.getZ(a)) * (p.getX(c) - p.getX(a)) - (p.getX(b) - p.getX(a)) * (p.getZ(c) - p.getZ(a));
    expect(up).toBeGreaterThan(0);
    area += up / 2;
  }
  expect(area).toBeCloseTo(40 * 40 - 10 * 10, 2);
  expect(p.getY(0)).toBeCloseTo(84, 0);
  expect(pondGeometry({ count: 0, polyStart: Uint32Array.of(0), ringStart: Uint32Array.of(0), xz: new Float32Array(0), level: new Float32Array(0) })).toBeNull();
});
