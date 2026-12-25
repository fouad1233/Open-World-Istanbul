/** The real player gets into every vehicle of the game with the key, from both sides, and out again. A failure is named after the vehicle: look at `seats` first. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { PlayerService, Vehicle, VehicleManifest } from '@contracts';
import { Catalogue, type CodeLoader } from './catalogue.ts';
import { Keys, openYard, type TestYard } from './yard.ts';

const manifests = import.meta.glob<VehicleManifest>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' });
const code = import.meta.glob('/src/content/vehicles/*/index.ts') as Record<string, CodeLoader>;
/** Boats need water and trains rails. */
const fleet = Object.values(manifests).filter((m) => m.kind !== 'boat' && m.kind !== 'rail');

let keys: Keys, yard: TestYard, player: PlayerService;
beforeAll(async () => {
  keys = new Keys();
  yard = await openYard({ player: true, more: [keys.module], catalogue: new Catalogue(manifests, code, () => {}) });
  player = yard.ctx.services.get('player');
}, 60000);
afterAll(() => yard.kernel.dispose());

describe('in and out', () => {
  it.each(fleet.map((m, i) => ({ id: m.id, i })))('$id', async ({ id, i }) => {
    const { width, length } = manifests[`/src/content/vehicles/${id}/vehicle.json`]!.dimensions, x = i * 30;
    for (const side of [-1, 1]) {
      const v = await yard.vehicles.spawn(id, { position: [x, 0.05, 0], yaw: 0, mode: 'parked', tags: ['owned'] });
      player.health = 100;
      await player.teleport([x + side * (width / 2 + 1.6), 0.02, -length * 0.15], (side * Math.PI) / 2);
      yard.run(0.4);
      let into = -1, out = -1;
      keys.tap('enter-exit');
      yard.run(8, (t) => void (into < 0 && player.vehicle === v && (into = t)));
      const from = side < 0 ? 'from the left' : 'from the right';
      expect(into, `gets in ${from}`).toBeGreaterThan(0);
      expect(v.driver, 'drives').toBe(player);
      keys.tap('enter-exit');
      yard.run(3, (t) => void (out < 0 && player.vehicle === null && (out = t)));
      expect(out, `gets out ${from}`).toBeGreaterThanOrEqual(0);
      const p = player.position, dx = Math.abs(p.x - v.position.x) - width / 2, dz = Math.abs(p.z - v.position.z) - length / 2;
      expect(p.y, 'feet on the ground').toBeLessThan(0.1);
      expect(p.y, 'feet on the ground').toBeGreaterThan(-0.1);
      // Wings and a balloon are wide but overhead.
      if (v.def.kind !== 'plane' && v.def.kind !== 'helicopter') expect(Math.max(dx, dz), 'beside the bodywork').toBeGreaterThan(-0.1);
      expect(Math.max(dx, dz), 'not far from it').toBeLessThan(2.5);
      expect([player.mode, player.character.animation, player.health]).toEqual(['foot', 'idle', 100]);
      yard.vehicles.despawn(v);
      yard.run(0.1);
    }
  }, 30000);
});

describe('a mission puts the player into another vehicle', () => {
  const [first, second] = fleet.filter((m) => m.kind === 'car').map((m) => m.id);
  const pair = async (x: number): Promise<Vehicle[]> => Promise.all([first, second].map((id, i) => yard.vehicles.spawn(id!, { position: [x + i * 5, 0.05, 60], yaw: 0, mode: 'parked', tags: ['owned'] })));

  it('out of the seat of the one he came in, at once, and only the new one obeys', async () => {
    const [a, b] = await pair(0);
    await player.teleport([-3, 0.02, 60], 0);
    player.enterVehicle(a!, 'driver');
    yard.run(6);
    expect(player.vehicle).toBe(a);
    expect(player.enterVehicle(b!, 'driver')).toBe(true);
    expect([player.vehicle, b!.driver, a!.driver, player.mode]).toEqual([b, player, null, 'vehicle']);
    const from = [a!.position.z, b!.position.z];
    keys.axes.throttle = 1;
    yard.run(3);
    keys.axes.throttle = 0;
    expect(Math.abs(a!.position.z - from[0]!), 'the old one stands').toBeLessThan(0.3);
    expect(from[1]! - b!.position.z, 'the new one drives').toBeGreaterThan(4);
    for (const v of [a!, b!]) yard.vehicles.despawn(v);
    yard.run(0.2);
  }, 30000);

  it('while he is still climbing out of it', async () => {
    const [a, b] = await pair(40);
    await player.teleport([37, 0.02, 60], 0);
    player.enterVehicle(a!, 'driver');
    yard.run(6);
    player.exitVehicle();
    yard.run(0.15);
    expect(player.enterVehicle(b!, 'driver')).toBe(true);
    yard.run(8);
    expect([player.vehicle, b!.driver, a!.driver]).toEqual([b, player, null]);
    for (const v of [a!, b!]) yard.vehicles.despawn(v);
    yard.run(0.2);
  }, 30000);
});
