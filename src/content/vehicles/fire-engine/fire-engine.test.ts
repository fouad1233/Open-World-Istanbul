import { buildModel } from '@kit/model/index.ts';
import { checkVehicle } from '@kit/vehicle/index.ts';
import { expect, it } from 'vitest';
import vehicle from './index.ts';

it('stands on its wheels, seats people inside and keeps the budgets', () => {
  expect(checkVehicle(vehicle).problems).toEqual([]);
});

it('has a ladder that turns, rises and slides out, one part hanging on the other', () => {
  const { nodes } = buildModel((b) => vehicle.build(b, { lod: 0, seed: 1 }), { lod: 0 });
  const parent = (name: string): string | undefined => nodes[nodes.find((n) => n.name === name)?.parent ?? -1]?.name ?? String(nodes.find((n) => n.name === name)?.parent);
  expect([parent('ladder'), parent('ladder.2'), parent('ladder.3')]).toEqual(['turret', 'ladder', 'ladder.2']);
  expect(vehicle.sound.siren).toBe('fire');
});
