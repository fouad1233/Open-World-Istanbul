import { expect, it, vi } from 'vitest';
import type { Vec3, Vehicle } from '@contracts';
import { loadInterior } from '../catalogue.ts';
import { Frame } from '../room/frame.ts';
import type { Site } from '../room/site.ts';
import { attachGarage } from './garage.ts';
import { fitsBay, readCars } from './stored-cars.ts';

const def = await loadInterior('garage');

vi.mock('../panels/garage-panel.ts', () => ({ GaragePanel: class { open(): void {} dispose(): void {} } }));

type Car = Vehicle & { colors: [string, string] };

const car = (id: string, color: string, health = 1000): Car => {
  const v = { def: { id }, health, colors: [color, '#000000'], position: { x: 0, y: 0, z: 0 }, engineOn: true, place: ([x, y, z]: Vec3) => void Object.assign(v.position, { x, y, z }) };
  return v as unknown as Car;
};

/** A garage between "the player comes in" and "the player leaves". */
function visit(state: Record<string, unknown>, driven: Car | null) {
  const frame = new Frame(100, 200, 20), player = { vehicle: driven as Car | null }, standing = new Set<Car>(driven ? [driven] : []);
  const vehicles = {
    spawn: (id: string, at: { position: Vec3; color?: string }) => {
      const v = car(id, at.color ?? 'any');
      v.place(at.position, 0);
      standing.add(v);
      return Promise.resolve(v);
    },
    despawn: (v: Car) => void standing.delete(v),
  };
  const services: Record<string, unknown> = { player, vehicles };
  const room = { id: 'garage', def, state, frame, toWorld: (p: Vec3) => frame.toWorld(p), offer: () => {}, ctx: { services: { tryGet: (n: string) => services[n] }, log: () => console } };
  const device = attachGarage({ room, offer: () => {}, play: () => undefined } as unknown as Site);
  return { player, standing, close: () => device.dispose!() };
}

it('keeps a car with its coat and its dents, and gives it back', async () => {
  const state: Record<string, unknown> = {}, first = visit(state, car('serce', '#c2362c', 640));
  // Parked, and the player walks out.
  first.player.vehicle = null;
  first.close();
  expect(first.standing.size).toBe(0);
  expect(readCars(state.cars, 4)).toEqual([{ id: 'serce', bay: 0, health: 640, color: '#c2362c' }]);

  const second = visit(state, car('kartal', '#1f3f77'));
  await Promise.resolve().then(() => {});
  await new Promise((r) => setTimeout(r));
  const old = [...second.standing].find((v) => v.def.id === 'serce')!;
  expect([old.colors[0], old.health]).toEqual(['#c2362c', 640]);
  // The two do not stand in one bay.
  const [a, b] = [...second.standing].map((v) => v.position);
  expect(Math.hypot(a!.x - b!.x, a!.z - b!.z)).toBeGreaterThan(3);
  // Drives out with the old one, the new one stays.
  second.player.vehicle = old;
  second.close();
  expect([...second.standing]).toEqual([old]);
  expect(readCars(state.cars, 4).map((c) => c.id)).toEqual(['kartal']);
});

it('has no room for a bus or a boat', () => {
  expect(fitsBay({ kind: 'car', dimensions: { length: 4.4, width: 1.8, height: 1.5 } })).toBe(true);
  expect(fitsBay({ kind: 'car', dimensions: { length: 12, width: 2.5, height: 3.1 } })).toBe(false);
  expect(fitsBay({ kind: 'boat', dimensions: { length: 5, width: 2, height: 1.5 } })).toBe(false);
});
