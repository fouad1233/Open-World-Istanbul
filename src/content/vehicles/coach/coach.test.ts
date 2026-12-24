import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';

it('stands on its wheels, seats people inside and keeps the budgets', () => {
  // A 14 m coach with three axles is a long vehicle.
  expect(checkVehicle(vehicle, { triangles: [30_000, 4_000, 600] }).problems).toEqual([]);
});
