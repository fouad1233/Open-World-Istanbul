import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';

it('stands on its wheels, seats people inside and keeps the budgets', () => {
  const { problems, triangles } = checkVehicle(vehicle);
  expect(problems).toEqual([]);
  expect(triangles[0]).toBeGreaterThan(12_000);
});
