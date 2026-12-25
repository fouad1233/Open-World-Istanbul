import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ColliderShape, EntityRef, GameContext, GameModule, ModuleManifest, RoadGraphService, Vec3, Vehicle, VehicleDef, VehicleService } from '@contracts';
import type { ModuleSource } from '@core';
import { Bring } from './bring.ts';
import { Cab } from './cab.ts';

/** Test worlds of the `vehicles` and `traffic` modules, loaded by path: modules do not import each other. */
interface Yard { kernel: { dispose(): void }; ctx: GameContext; vehicles: VehicleService; run(seconds: number, each?: () => void): void; person(kind: 'player' | 'npc', at?: Vec3): EntityRef }
interface YardModule { SEDAN: VehicleDef; MOTO: VehicleDef; openYard(o: { ground: readonly ColliderShape[]; more: readonly ModuleSource[] }): Promise<Yard> }
interface BenchModule { hasMap: boolean; toLocal(lat: number, lon: number): { x: number; z: number }; openCity(now: () => number): Promise<RoadGraphService & { signals: object; data: { points: { y: Float32Array } } }> }
const yardModule = import.meta.glob<YardModule>('/src/modules/gameplay/vehicles/yard.ts'), benchModule = import.meta.glob<BenchModule>('/src/modules/gameplay/traffic/bench.ts'), trafficModule = import.meta.glob<{ default: GameModule }>('/src/modules/gameplay/traffic/index.ts'), trafficManifest = import.meta.glob<ModuleManifest>('/src/modules/gameplay/traffic/manifest.json', { eager: true, import: 'default' });
const bench = await Object.values(benchModule)[0]!();

describe.skipIf(!bench.hasMap)('a taxi on the real streets of Kadıköy', () => {
  let yard: Yard, roads: Awaited<ReturnType<BenchModule['openCity']>>;
  const here = bench.toLocal(40.9906, 29.0263), clock = { now: () => 0 };
  const player = { id: 0, kind: 'player', mode: 'foot', position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.3, alive: true, tags: new Set(), vehicle: null as Vehicle | null, damage() {}, exitVehicle() {} };

  beforeAll(async () => {
    const { openYard, SEDAN } = await Object.values(yardModule)[0]!();
    Object.assign(SEDAN, { traffic: 1 });
    roads = await bench.openCity(() => clock.now());
    // The test world is flat, so its streets are.
    roads.data.points.y.fill(0);
    const map: ModuleSource = {
      manifest: { id: 'roads', layer: 'engine', title: { tr: '', en: '' }, summary: '', provides: ['roads', 'signals', 'player', 'characters', 'ui'], requires: ['entities'] },
      load: async () => ({ default: { init(ctx) {
        clock.now = () => ctx.time.elapsed;
        const spot = roads.nearest(here.x, here.z, { mode: 'car' })!.point, give = (id: string, service: unknown): void => ctx.services.provide(id as 'player', service as never);
        give('roads', roads);
        give('signals', roads.signals);
        Object.assign(player.position, { x: spot[0] + 7, y: spot[1], z: spot[2] + 7 });
        ctx.services.get('entities').add(player as never);
        give('player', player);
        give('ui', { t: (t: { tr: string }) => t.tr, money: String });
        give('characters', { archetypes: new Map([['local-man', {}]]), randomLook: () => ({}), create: (look: unknown) => ({ look, position: { x: 0, y: 0, z: 0 }, yaw: 0, visible: true, animation: 'idle', play() {}, dispose() {} }) });
      } } satisfies GameModule }),
    };
    yard = await openYard({ ground: [{ shape: 'box', center: [here.x, -1, here.z], halfExtents: [2500, 1, 2500] }], more: [map, { manifest: Object.values(trafficManifest)[0]!, load: Object.values(trafficModule)[0]! }] });
    for (let i = 0; i < 24; i++) {
      yard.run(0.5);
      await new Promise((r) => setTimeout(r));
    }
  }, 180_000);
  afterAll(() => yard?.kernel.dispose());

  it('comes to the player, stops within reach, and drives to an address', async () => {
    const { ctx } = yard, spawn = yard.vehicles.spawn.bind(yard.vehicles);
    // The test world knows one car.
    yard.vehicles.spawn = (id, at) => spawn(id === 'taxi' ? 'sedan' : id, at);
    const cab = new Cab(ctx);
    expect(await cab.call()).toBeNull();
    const v = cab.vehicle!, start = Math.hypot(v.position.x - player.position.x, v.position.z - player.position.z);
    expect(start).toBeGreaterThan(60);
    let t = 0;
    for (; t < 240 && cab.state === 'coming'; t++) yard.run(1, () => cab.update(1 / 60));
    const near = Math.hypot(v.position.x - player.position.x, v.position.z - player.position.z);
    console.log(`taxi: from ${start.toFixed(0)} m, here after ${t} s, ${near.toFixed(0)} m away, ${cab.state}`);
    expect(cab.state).toBe('waiting');
    expect(t).toBeLessThan(100);
    expect(near).toBeLessThan(35);
    // Rides at the back.
    ctx.events.emit('vehicle:entered', { vehicle: v, who: player as never, seat: v.def.seats.at(-1)!.id });
    player.vehicle = v;
    expect(cab.state).toBe('aboard');
    expect(cab.go({ name: { tr: 'Adres', en: 'Address' }, x: here.x + 230, z: here.z + 160 })).toBe(true);
    for (t = 0; t < 400 && cab.state === 'riding'; t++) yard.run(1, () => (Object.assign(player.position, v.position), cab.update(1 / 60)));
    console.log(`ride: ${t} s, ${cab.driven.toFixed(0)} m, ${cab.fare} lira, ${cab.state}`);
    expect(cab.state).toBe('arrived');
    expect(cab.pay(0)).toBe(true);
    player.vehicle = null;
    cab.dispose();
  }, 240_000);

  it('several couriers in a row find the door', async () => {
    let good = 0;
    const spots = [[60, 0], [-120, 90], [150, -140]] as const, seconds: string[] = [];
    for (const [dx, dz] of spots) {
      const p = roads.nearest(here.x + dx, here.z + dz, { mode: 'car' })!.point;
      Object.assign(player.position, { x: p[0] + 5, z: p[2] + 5 });
      const bring = await Bring.call(yard.ctx, 'sedan', { style: 'hurried' });
      if (!bring) continue;
      let t = 0, state = bring.update(0);
      for (; t < 240 && state === 'coming'; t++) yard.run(1, () => (state = bring.update(1 / 60)));
      seconds.push(`${t} s ${state} ${bring.distance.toFixed(0)} m`);
      if (state === 'here' && bring.distance < 35) good++;
      bring.handle.release();
      yard.vehicles.despawn(bring.vehicle);
    }
    console.log('couriers:', seconds.join(', '));
    expect(good).toBeGreaterThanOrEqual(2);
  }, 240_000);
});
