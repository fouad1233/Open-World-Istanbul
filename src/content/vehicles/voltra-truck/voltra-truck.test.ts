import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';

it('stands on its wheels, seats people inside and keeps the budgets', () => {
  // Flat plates need few triangles: only the upper limits count.
  expect(checkVehicle(vehicle, { triangles: [25000, 4000, 600] }).problems).toEqual([]);
});
