import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';

it('stands on its wheels and seats four, with the budgets of a small cart', () => {
  // Explicit limits: an open cart needs far fewer triangles than the smallest car.
  expect(checkVehicle(vehicle, { triangles: [25_000, 4_000, 600] }).problems).toEqual([]);
  expect(vehicle.seats).toHaveLength(4);
});
