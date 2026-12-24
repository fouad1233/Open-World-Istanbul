import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ColliderShape, EntityRef, GameContext, Vec3, Vehicle, VehicleService } from '@contracts';
import '@contracts/ext/vehicles.ts';
import { rampHull } from '../view/ramp-shape.ts';

interface TestYard {
  kernel: { dispose(): void };
  ctx: GameContext;
  vehicles: VehicleService;
  run(seconds: number, each?: () => void): void;
  person(kind: 'player' | 'npc', at?: Vec3): EntityRef;
}
/** The test world of the `vehicles` module: a real car on real wheels. */
const yardModule = import.meta.glob<{ openYard(o: { ground: readonly ColliderShape[] }): Promise<TestYard> }>('/src/modules/gameplay/vehicles/yard.ts');
const RUN = 110, SIZE = { length: 9, height: 2.2, width: 4.5 };

describe('a family car on the ramp', () => {
  let yard: TestYard;
  beforeAll(async () => {
    yard = await (await Object.values(yardModule)[0]!()).openYard({ ground: [{ shape: 'box', center: [0, -1, 0], halfExtents: [400, 1, 400] }] });
  }, 60000);
  afterAll(() => yard?.kernel.dispose());

  it('takes off, flies far enough for a medal and lands in one piece', async () => {
    yard.ctx.services.tryGet('physics')!.addStatic([rampHull(SIZE)], { position: [0, 0, -RUN], yaw: 0 });
    const car: Vehicle = await yard.vehicles.spawn('sedan', { position: [0, 0.05, 0], yaw: 0, mode: 'dynamic' });
    yard.vehicles.enter(yard.person('npc'), car, 'driver');
    car.engineOn = true;
    let from: Vec3 | null = null, far = 0, top = 0, fast = 0;
    yard.run(14, () => {
      const { x, y, z } = car.position, air = !!car.wheels?.length && car.wheels.every((w) => !w.grounded);
      car.controls.throttle = z > -RUN - SIZE.length ? 1 : 0;
      car.controls.brake = z < -RUN - 45 ? 1 : 0;
      top = Math.max(top, y);
      fast = Math.max(fast, car.speed);
      if (air) from ??= [x, y, z];
      else if (from) {
        far = Math.max(far, Math.hypot(x - from[0], z - from[2]));
        from = null;
      }
    });
    if (process.env.MISSIONS_PRINT) console.log(`LEAP ${far.toFixed(1)} m at ${(fast * 3.6).toFixed(0)} km/h, ${top.toFixed(1)} m high, health ${car.health.toFixed(0)}`);
    expect(far).toBeGreaterThan(14);
    expect(car.health).toBeGreaterThan(400);
  }, 60000);
});
