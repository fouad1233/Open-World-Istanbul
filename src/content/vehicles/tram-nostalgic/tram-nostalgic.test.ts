import { expect, it } from 'vitest';
import { checkVehicle } from '@kit/vehicle/check.ts';
import def from './index.ts';

it('is a sound vehicle with 1 car and seats inside', () => {
  const { problems } = checkVehicle(def, { triangles: [1 * 33_000, 1 * 4_500, 1 * 420] });
  // Flanges run 3 cm below the rail head, and the thin pantograph disappears in the distance.
  expect(problems.filter((p) => !/0\.0[23] m into the ground|LOD [12]: height/.test(p))).toEqual([]);
  expect(def.consist.cars.length).toBe(1);
  expect(def.seats[0]!.role).toBe('driver');
});
