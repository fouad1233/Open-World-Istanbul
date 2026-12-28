import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hasMap, toLocal } from './bench.ts';
import { openTrafficYard, type TrafficYard } from './yard.ts';

/** Metres east of the origin where the second part of the map begins; the D-100 and the motorway O-4 cross it here. */
const BORDER = 34 * 512, PLACES = { 'D-100': [toLocal(40.9172, 29.1765), toLocal(40.9135, 29.1885)], 'O-4': [toLocal(40.9917, 29.1755), toLocal(40.9877, 29.1925)] } as const;

describe.skipIf(!hasMap)('the driver of the game at the border of the first map', () => {
  let stage: TrafficYard;
  beforeAll(async () => {
    stage = await openTrafficYard({ x: BORDER, z: 7500 }, 6500);
  }, 120_000);
  afterAll(() => stage?.yard.kernel.dispose());

  it.each(Object.entries(PLACES))('drives over it on the %s as if nothing were there', async (_, [from, to]) => {
    const { yard, drivers, roads } = stage, start = roads.nearest(from.x, from.z, { mode: 'car' })!, a = roads.sample(start.lane), goal = roads.nearest(to.x, to.z, { mode: 'car' })!.point;
    const car = await yard.vehicles.spawn('sedan', { position: [a.x, a.y + 0.1, a.z], yaw: a.yaw, mode: 'dynamic', tags: ['mission'] }), ride = drivers.drive(car, { to: goal, style: 'normal' });
    let slowest = Infinity, seconds = 0;
    for (; seconds < 400 && ride.state !== 'arrived' && ride.state !== 'stopped' && ride.state !== 'stuck'; seconds++) {
      yard.run(1);
      if (Math.abs(car.position.x - BORDER) < 40) slowest = Math.min(slowest, Math.abs(car.speed));
    }
    expect(ride.state, `after ${seconds} s at ${car.position.x.toFixed(0)}, ${car.position.z.toFixed(0)}`).toBe('arrived');
    expect(Math.hypot(car.position.x - goal[0], car.position.z - goal[2])).toBeLessThan(20);
    // It never brakes for the border.
    expect(slowest).toBeGreaterThan(9);
    ride.release();
    yard.vehicles.despawn(car);
  }, 90_000);
});
