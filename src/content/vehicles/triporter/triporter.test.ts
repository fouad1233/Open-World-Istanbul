import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';

it('stands on its three wheels, seats its driver and keeps the budgets, loaded and empty', () => {
  expect(checkVehicle(vehicle, { liveries: ['bos'] }).problems).toEqual([]);
});
