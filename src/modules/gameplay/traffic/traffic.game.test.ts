import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ColliderShape, EntityRef, GameContext, GameModule, Vec3, Vehicle, VehicleDef, VehicleService } from '@contracts';
import type { DriverService } from '@contracts/ext/drivers.ts';
import type { ModuleSource } from '@core';
import { hasMap, openCity, toLocal } from './bench.ts';
import manifest from './manifest.json' with { type: 'json' };

/** Test world of the `vehicles` module, loaded by path: modules do not import each other. */
interface TestYard {
  kernel: { dispose(): void };
  ctx: GameContext;
  vehicles: VehicleService;
  run(seconds: number, each?: () => void): void;
  person(kind: 'player' | 'npc', at?: Vec3): EntityRef;
}
interface YardModule { SEDAN: VehicleDef; MOTO: VehicleDef; openYard(o: { ground: readonly ColliderShape[]; more: readonly ModuleSource[] }): Promise<TestYard> }
const yardModule = import.meta.glob<YardModule>('/src/modules/gameplay/vehicles/yard.ts');

describe.skipIf(!hasMap)('traffic with real vehicles and physics', () => {
  let yard: TestYard, me: ReturnType<TestYard['person']>, drivers: DriverService;
  const here = toLocal(40.9906, 29.0263), clock = { now: () => 0 };
  const byNear = (x: number, z: number, r: number): Vehicle[] => [...yard.vehicles.all].filter((v) => v.tags.has('traffic') && Math.hypot(v.position.x - x, v.position.z - z) < r);
  let roads: Awaited<ReturnType<typeof openCity>>;

  beforeAll(async () => {
    const { openYard, SEDAN, MOTO } = await Object.values(yardModule)[0]();
    Object.assign(SEDAN, { traffic: 1 });
    Object.assign(MOTO, { traffic: 0.15 });
    roads = await openCity(() => clock.now());
    // The test world is flat, so its streets are.
    (roads as unknown as { data: { points: { y: Float32Array } } }).data.points.y.fill(0);
    const map: ModuleSource = {
      manifest: { id: 'roads', layer: 'engine', title: { tr: '', en: '' }, summary: '', provides: ['roads', 'signals', 'player', 'characters'], requires: ['entities'] },
      load: async () => ({ default: { init(ctx) {
        clock.now = () => ctx.time.elapsed;
        ctx.services.provide('roads', roads);
        ctx.services.provide('signals', roads.signals);
        const spot = roads.nearest(here.x, here.z, { mode: 'car' })!.point;
        const who = { id: 0, kind: 'player', position: { x: spot[0] + 9, y: spot[1], z: spot[2] + 9 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.3, alive: true, tags: new Set(), vehicle: null, harm: 0, damage(i: { amount: number }) { this.harm += i.amount; } };
        me = ctx.services.get('entities').add(who as never) as never;
        ctx.services.provide('player', who as never);
        const figure = (look: unknown): unknown => ({ look, position: { x: 0, y: 0, z: 0 }, yaw: 0, visible: true, animation: 'idle', play() {}, dispose() {} });
        ctx.services.provide('characters', { archetypes: new Map([['local-man', {}]]), randomLook: () => ({}), create: figure } as never);
      } } satisfies GameModule }),
    };
    const traffic = { manifest: manifest as ModuleSource['manifest'], load: () => import('./index.ts') };
    yard = await openYard({ ground: [{ shape: 'box', center: [here.x, -1, here.z], halfExtents: [2500, 1, 2500] }], more: [map, traffic] });
    drivers = yard.ctx.services.get('drivers');
    for (let i = 0; i < 40; i++) {
      yard.run(0.5);
      await new Promise((r) => setTimeout(r));
    }
  }, 120_000);
  afterAll(() => yard?.kernel.dispose());

  it('fills the streets with cars that stay on them', () => {
    const cars = byNear(here.x, here.z, 600);
    expect(cars.length).toBeGreaterThan(25);
    for (const v of cars) expect(roads.nearest(v.position.x, v.position.z, { mode: 'car', y: v.position.y })!.distance).toBeLessThan(11);
    expect(cars.filter((v) => Math.abs(v.speed) > 2).length).toBeGreaterThan(6);
    const t = performance.now(), cpu = process.cpuUsage();
    yard.run(10);
    const used = process.cpuUsage(cpu);
    console.log(`${cars.length} cars; everything ${((used.user + used.system) / 1000 / 600).toFixed(2)} ms CPU per frame, wall ${((performance.now() - t) / 600).toFixed(2)}; F3: ${yard.ctx.debug.items.filter((d) => d.group === 'Traffic' && d.kind === 'value').map((d) => `${d.label} ${(d as { read(): unknown }).read()}`).join(' | ')}`);
  });

  it('stops for a car across the road, honks, goes round it or waits', async () => {
    const lane = roads.nearest(here.x + 60, here.z, { mode: 'car' })!, e = lane.edge, a = roads.sample({ edge: e.id, direction: 1, lane: 0, s: e.length / 2 });
    const block = await yard.vehicles.spawn('sedan', { position: [a.x, a.y + 0.1, a.z], yaw: a.yaw + Math.PI / 2, mode: 'dynamic' });
    // Whoever was right there could not stop.
    yard.run(4);
    let crashes = 0, honks = 0;
    const off = yard.ctx.events.on('vehicle:crash', ({ vehicle, other }) => {
      if (vehicle !== block && other !== block) return;
      crashes++;
    });
    yard.run(60, () => void (honks += [...yard.vehicles.all].some((v) => v.controls.horn) ? 1 : 0));
    off();
    console.log(`blocked road: ${crashes} crashes, ${byNear(a.x, a.z, 40).length} cars near, horn ${(honks / 60).toFixed(1)} s`);
    expect(crashes).toBe(0);
    yard.vehicles.despawn(block);
  });

  it('comes back to its lane after a crash', async () => {
    const cars = byNear(here.x, here.z, 200).filter((v) => v.mode === 'kinematic' && v.speed > 3 && v.def.kind === 'car' && v.health === 1000);
    // Some turn off before they are hit.
    for (const victim of cars.slice(0, 5)) {
      if (victim.mode !== 'kinematic') continue;
      const { x, y, z } = victim.position, s = Math.sin(victim.yaw), c = Math.cos(victim.yaw), modes: string[] = [];
      const ram = await yard.vehicles.spawn('sedan', { position: [x + s * 6, y + 0.1, z + c * 6], yaw: victim.yaw, mode: 'dynamic' });
      ram.body.setLinvel({ x: -s * 19, y: 0, z: -c * 19 }, true);
      yard.run(1.5, () => { if (modes.at(-1) !== victim.mode) modes.push(victim.mode); });
      if (modes.includes('dynamic')) yard.run(25, () => { if (modes.at(-1) !== victim.mode) modes.push(victim.mode); });
      yard.vehicles.despawn(ram);
      console.log('rammed:', modes.join(' > '), `health ${victim.health.toFixed(0)}`, victim.indicators);
      if (!modes.includes('dynamic')) continue;
      // Others may hit it again later.
      expect(modes.join()).toContain('dynamic,kinematic');
      expect(victim.health).toBeGreaterThan(300);
      return;
    }
    expect.fail('nobody was hit');
  });

  it('takes a passenger to an address and stops there', async () => {
    const from = roads.nearest(here.x + 60, here.z, { mode: 'car' })!, a = roads.sample(from.lane), car = await yard.vehicles.spawn('sedan', { position: [a.x, a.y + 0.1, a.z], yaw: a.yaw, mode: 'dynamic', tags: ['mission'] });
    const goal = roads.nearest(here.x + 230, here.z + 160, { mode: 'car' })!.point, ride = drivers.drive(car, { to: goal, style: 'hurried' });
    let seconds = 0;
    for (; seconds < 400 && ride.state !== 'arrived' && ride.state !== 'stopped'; seconds++) yard.run(1);
    const left = Math.hypot(car.position.x - goal[0], car.position.z - goal[2]);
    console.log(`taxi ride: ${car.health.toFixed(0)} ${ride.state} after ${seconds} s, ${left.toFixed(0)} m from the door, mode ${car.mode}, ${(ride as unknown as { note: string }).note}`);
    expect(ride.state).toBe('arrived');
    expect(left).toBeLessThan(16);
    ride.release();
    yard.vehicles.despawn(car);
  }, 60_000);

  it('hunts a car that runs away', async () => {
    const a = roads.nearest(here.x, here.z + 90, { mode: 'car' })!, p = roads.sample(a.lane), start: Vec3 = [p.x, p.y + 0.1, p.z];
    const thief = await yard.vehicles.spawn('sedan', { position: start, yaw: p.yaw, mode: 'dynamic', tags: ['mission'] }), police = await yard.vehicles.spawn('sedan', { position: [p.x + Math.sin(p.yaw) * 12, p.y + 0.1, p.z + Math.cos(p.yaw) * 12], yaw: p.yaw, mode: 'dynamic', tags: ['mission'] });
    const run = drivers.drive(thief, { style: 'flee', topSpeed: 16 }), hunt = drivers.drive(police, { follow: thief, style: 'chase' });
    let near = 0, gone = 0;
    yard.run(40, () => {
      near += Math.hypot(thief.position.x - police.position.x, thief.position.z - police.position.z) < 25 ? 1 / 60 : 0;
      gone = Math.max(gone, Math.hypot(thief.position.x - start[0], thief.position.z - start[2]));
    });
    console.log(`chase: thief got ${gone.toFixed(0)} m away, police within 25 m for ${near.toFixed(0)} of 40 s, ${(run as unknown as { note: string }).note} / ${(hunt as unknown as { note: string }).note}, ${thief.mode}, engine ${thief.engineOn}, throttle ${thief.controls.throttle.toFixed(1)} brake ${thief.controls.brake} hand ${thief.controls.handbrake} at ${thief.position.y.toFixed(1)} health ${thief.health.toFixed(0)}`);
    expect(gone).toBeGreaterThan(60);
    expect(near).toBeGreaterThan(8);
    run.release();
    hunt.release();
  }, 60_000);
});
