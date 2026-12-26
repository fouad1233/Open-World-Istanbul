import { expect, it } from 'vitest';
import type { EntityRef } from '@contracts';
import { shadeOf } from './feet.ts';

it('people on the ground have a shade, who jumps or lies dead has none', () => {
  const body = (y: number, alive = true): EntityRef => ({ position: { x: 0, y, z: 0 }, radius: 0.3, alive }) as unknown as EntityRef;
  expect(shadeOf(body(5), 5)).toBeCloseTo(0.45);
  expect(shadeOf(body(5.2), 5)).toBeLessThan(0.3);
  expect(shadeOf(body(6), 5)).toBe(0);
  expect(shadeOf(body(5, false), 5)).toBe(0);
});
