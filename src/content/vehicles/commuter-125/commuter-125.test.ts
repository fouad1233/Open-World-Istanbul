import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';
import { LOADS } from './loads.ts';

it('stands on its wheels, seats people inside and keeps the budgets with every load', () => {
  expect(checkVehicle(vehicle, { liveries: LOADS }).problems).toEqual([]);
});
