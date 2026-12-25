import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';

it('stands on its wheels, seats people inside and keeps the budgets', () => {
  expect(checkVehicle(vehicle).problems).toEqual([]);
});

it('has a siren', () => {
  expect(vehicle.sound.siren).toBe('ambulance');
});
