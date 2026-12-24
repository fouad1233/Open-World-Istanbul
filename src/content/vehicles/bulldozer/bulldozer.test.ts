import { buildModel } from '@kit/model/index.ts';
import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';

it('stands on its wheels, seats people inside and keeps the budgets', () => {
  const { problems, triangles } = checkVehicle(vehicle);
  expect(problems).toEqual([]);
  expect(triangles[0]).toBeGreaterThan(12_000);
});

it('has sprockets, a blade and a ripper as parts', () => {
  const { nodes } = buildModel((b) => vehicle.build(b, { lod: 0, seed: 1 }), { lod: 0 });
  expect(nodes.map((n) => n.name)).toEqual(expect.arrayContaining(['wheel.fl', 'blade', 'ripper']));
});
