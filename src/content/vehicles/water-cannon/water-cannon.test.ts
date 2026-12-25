import { buildModel } from '@kit/model/index.ts';
import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';

it('stands on its wheels, seats people inside and keeps the budgets', () => {
  expect(checkVehicle(vehicle).problems).toEqual([]);
});

it('has a siren', () => {
  expect(vehicle.sound.siren).toBe('police');
});

it('can aim both water cannons', () => {
  const names = buildModel((b) => vehicle.build(b, { lod: 0, seed: 1 }), { lod: 0 }).nodes.map((n) => n.name);
  expect(names).toEqual(expect.arrayContaining(['turret', 'cannon', 'turret.rear', 'cannon.rear']));
});
