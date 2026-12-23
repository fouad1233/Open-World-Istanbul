import { expect, it } from 'vitest';
import { checkVehicle } from '@kit/vehicle/check.ts';
import def from './index.ts';

it('is a sound vehicle with 4 cars and seats inside', () => {
  const { problems } = checkVehicle(def, { triangles: [4 * 33_000, 4 * 4_500, 4 * 420] });
  // Flanges run 3 cm below the rail head, and the thin pantograph disappears in the distance.
  expect(problems.filter((p) => !/0\.0[23] m into the ground|LOD [12]: height/.test(p))).toEqual([]);
  expect(def.consist.cars.length).toBe(4);
  expect(def.seats[0]!.role).toBe('driver');
});
