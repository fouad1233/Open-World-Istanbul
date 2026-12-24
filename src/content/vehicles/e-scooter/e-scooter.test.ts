import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';

it('stands on its wheels, carries its standing rider and keeps the budgets', () => {
  expect(checkVehicle(vehicle).problems).toEqual([]);
  expect(vehicle.seats[0]!.pose).toBe('stand');
});
