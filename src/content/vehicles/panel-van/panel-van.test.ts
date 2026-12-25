import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';

it('stands on its wheels, seats people inside and keeps the budgets in every livery', () => {
  expect(checkVehicle(vehicle, { liveries: ['plain', 'bakery', 'cargo', 'florist'] }).problems).toEqual([]);
});
