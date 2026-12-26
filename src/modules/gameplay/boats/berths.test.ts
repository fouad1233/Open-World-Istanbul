import type { Vehicle } from '@contracts';
import { expect, it } from 'vitest';
import { Berths, entangled, wedged } from './berths.ts';

const boat = (x: number, z: number, yaw: number, length = 40, width = 10, mode: Vehicle['mode'] = 'parked') =>
  ({ position: { x, y: 0, z }, velocity: { x: 0, y: 0, z: 0 }, yaw, mode, driver: null, def: { dimensions: { length, width, height: 5 } } }) as unknown as Vehicle;

it('knows hulls inside each other from hulls side by side', () => {
  expect(entangled(boat(0, 0, 0), boat(2, 1, 0.1))).toBe(true);
  // Bow to the north: 40 m along z, 10 m along x.
  expect(entangled(boat(0, 0, 0), boat(10, 0, 0))).toBe(false);
  expect(entangled(boat(0, 0, 0), boat(8, 0, 0))).toBe(true);
  expect(entangled(boat(0, 0, 0), boat(0, 41, 0))).toBe(false);
  // Across the bow, and past a corner that only the bounding boxes share.
  expect(entangled(boat(0, 0, 0), boat(0, 22, Math.PI / 2))).toBe(true);
  expect(entangled(boat(0, 0, 0), boat(0, 26, Math.PI / 2))).toBe(false);
  expect(entangled(boat(0, 0, Math.PI / 4), boat(20, 0, Math.PI / 4))).toBe(false);
});

it('leaves a boat asleep whose hull reaches into the quay', () => {
  // The quay begins at x = 5: everything east of it is stone.
  const quay = (at: { x: number }, r: number): boolean => at.x + r > 5, inside = boat(1.5, 0, 0), free = boat(-1, 60, 0), across = boat(-10, 120, Math.PI / 2);
  expect([inside, free, across].map((b) => wedged(b, quay))).toEqual([true, false, true]);
  new Berths(quay).update(1, [inside, free, across], { x: 0, y: 0, z: 60 });
  expect([inside.mode, free.mode, across.mode]).toEqual(['parked', 'dynamic', 'parked']);
});

it('sends a boat back to sleep that is pushed by a quay which came later, but not one that ran into it', () => {
  const berths = new Berths(), still = boat(0, 0, 0), fast = boat(60, 0, 0);
  berths.update(1, [still, fast], { x: 0, y: 0, z: 0 });
  expect([still.mode, fast.mode]).toEqual(['dynamic', 'dynamic']);
  Object.assign(fast.velocity, { x: 6 });
  berths.pushed(still);
  berths.pushed(fast);
  berths.update(1, [still, fast], { x: 0, y: 0, z: 0 });
  expect([still.mode, fast.mode]).toEqual(['parked', 'dynamic']);
});

it('leaves a boat asleep that lies in the ship of a ferry line', () => {
  const line = boat(0, 0, 0, 40, 10, 'kinematic'), inside = boat(2, 0, 0.05), beside = boat(14, 0, 0);
  new Berths().update(1, [line, inside, beside], { x: 0, y: 0, z: 30 });
  expect([line.mode, inside.mode, beside.mode]).toEqual(['kinematic', 'parked', 'dynamic']);
});
