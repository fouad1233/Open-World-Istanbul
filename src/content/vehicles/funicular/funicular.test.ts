import { expect, it } from 'vitest';
import { checkVehicle } from '@kit/vehicle/check.ts';
import def from './index.ts';

it('is a sound vehicle with 2 cars', () => {
  const { problems } = checkVehicle(def, { triangles: [2 * 33_000, 2 * 4_500, 2 * 600] });
  // Flanges run 3 cm below the rail head, and thin pantographs and hangers disappear in the distance.
  expect(problems.filter((p) => !/0\.0[23] m into the ground|LOD [12]: height/.test(p))).toEqual([]);
  expect(def.consist.cars.length).toBe(2);
  expect(def.seats[0]!.role).toBe('driver');
});
