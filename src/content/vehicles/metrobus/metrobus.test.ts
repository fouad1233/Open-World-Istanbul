import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';

it('stands on six wheels, seats people inside and keeps the budgets of a long vehicle', () => {
  expect(checkVehicle(vehicle, { triangles: [40_000, 6_000, 600] }).problems).toEqual([]);
  expect(vehicle.wheels).toHaveLength(6);
});
