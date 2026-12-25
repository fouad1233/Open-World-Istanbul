import { expect, it } from 'vitest';
import type { EntityRef, EntityService, Vehicle } from '@contracts';
import { angleDelta, clamp } from '@core';
import { Skipper } from './skipper.ts';

const boat = (x: number, z: number, yaw: number): Vehicle => ({ kind: 'vehicle', position: { x, y: 0, z }, yaw, radius: 5, def: { kind: 'boat', dimensions: { length: 9, width: 3, height: 3 } } }) as unknown as Vehicle;

/** Sails for some minutes with a simple rudder; returns the least depth of the island's shore distance on the way. */
function sail(self: Vehicle, to: [number, number, number], others: Vehicle[], land: (x: number, z: number) => boolean, each: () => void): number {
  const sea = { isWater: (x: number, z: number) => !land(x, z), waterDepth: (x: number, z: number) => (land(x, z) ? 0 : 12) }, entities = { near: () => others as EntityRef[] } as unknown as EntityService;
  const skipper = new Skipper(), p = self.position as { x: number; z: number };
  let seconds = 0;
  for (; seconds < 900 && Math.hypot(to[0] - p.x, to[2] - p.z) > 20; seconds += 0.5) {
    skipper.plan(sea, entities, self, to, 8, 0.7, 0.5);
    (self as { yaw: number }).yaw += clamp(angleDelta(self.yaw, skipper.course), -0.25, 0.25);
    const v = 8 * skipper.power;
    p.x -= Math.sin(self.yaw) * v * 0.5;
    p.z -= Math.cos(self.yaw) * v * 0.5;
    expect(land(p.x, p.z)).toBe(false);
    each();
  }
  return seconds;
}

it('sails round an island and through a strait', () => {
  // An island of 150 m in the way, land on both sides with a gap of 120 m behind it.
  const land = (x: number, z: number): boolean => Math.hypot(x, z - 400) < 150 || (Math.abs(z - 900) < 60 && Math.abs(x - 200) > 60);
  expect(sail(boat(0, 0, Math.PI), [0, 0, 1300], [], land, () => {})).toBeLessThan(600);
});

it('gives way to starboard', () => {
  const me = boat(0, 0, 0), other = boat(0, -300, Math.PI);
  let closest = Infinity, side = 0;
  sail(me, [0, 0, -700], [other], () => false, () => {
    (other.position as { z: number }).z += 2;
    const d = Math.hypot(me.position.x - other.position.x, me.position.z - other.position.z);
    if (d < closest) [closest, side] = [d, me.position.x];
  });
  expect(closest).toBeGreaterThan(9);
  // North is -z, so starboard of a boat that goes north is +x.
  expect(side).toBeGreaterThan(0);
});
