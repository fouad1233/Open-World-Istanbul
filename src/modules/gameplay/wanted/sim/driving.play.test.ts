import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ColliderShape, GameContext, GameModule, ModuleManifest, RoadGraphService, Vehicle, VehicleDef, VehicleManifest, VehicleService } from '@contracts';
import '@contracts/ext/drivers.ts';
import type { ModuleSource } from '@core';
import { blockAhead } from '../places.ts';
import type { Wanted } from '../system.ts';
import { RoadBlock } from '../units/road-block.ts';
import { SpikeStrip } from '../units/spikes.ts';

/** Real cars, real drivers, the real road net laid on a flat ground, no houses, no people. By path: modules do not import each other. */
interface Yard { kernel: { dispose(): void }; ctx: GameContext; vehicles: VehicleService; run(seconds: number, each?: (t: number) => void, fps?: number): void }
interface YardFile { openYard(o: { ground: readonly ColliderShape[]; more: readonly ModuleSource[]; catalogue: unknown }): Promise<Yard> }
interface Bench { hasMap: boolean; openCity(now: () => number): Promise<RoadGraphService & { signals: unknown }>; toLocal(lat: number, lon: number): { x: number; z: number } }
const file = <T>(modules: Record<string, () => Promise<unknown>>): Promise<T> => Object.values(modules)[0]!() as Promise<T>;
const bench = await file<Bench>(import.meta.glob('/src/modules/gameplay/traffic/bench.ts'));
const manifests = import.meta.glob<ModuleManifest>('/src/modules/gameplay/{traffic,combat,wanted,aircraft}/manifest.json', { eager: true, import: 'default' });
const code = import.meta.glob<{ default: GameModule }>('/src/modules/gameplay/{traffic,combat,wanted,aircraft}/index.ts');
const cars = import.meta.glob<VehicleManifest>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' }), carCode = import.meta.glob<{ default: VehicleDef }>('/src/content/vehicles/*/index.ts');

/**
 * The chase runs in simulated time, but code loads and models are built in real time. One after the other, and nobody drives on before all
 * of them are here: a slow machine sees the same chase as a fast one.
 */
let queue: Promise<unknown> = Promise.resolve();
const inTurn = Object.fromEntries(Object.entries(carCode).map(([path, load]) => [path, () => (queue = queue.then(load)) as ReturnType<typeof load>]));
const coming = new Set<Promise<unknown>>();
async function arrived(): Promise<void> {
  do {
    await Promise.allSettled(coming);
    await new Promise((r) => setTimeout(r));
  } while (coming.size);
}

describe.skipIf(!bench.hasMap)('a chase with real cars', () => {
  let yard: Yard, wanted: Wanted, roads: RoadGraphService;
  const here = bench.toLocal(40.9906, 29.0263), clock = { now: () => 0 };
  const me = { id: 0, kind: 'player', position: { x: here.x, y: 0, z: here.z }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.3, alive: true, tags: new Set(), vehicle: null as Vehicle | null, mode: 'vehicle', harm: 0, damage(i: { amount: number }) { this.harm += i.amount; }, exitVehicle() {}, lock: () => () => {}, character: { look: { top: {}, bottom: {}, hair: {} }, play() {}, hold() {}, lookAt() {} } };

  beforeAll(async () => {
    const [{ openYard }, { Catalogue }] = [await file<YardFile>(import.meta.glob('/src/modules/gameplay/vehicles/yard.ts')), await file<{ Catalogue: new (...a: unknown[]) => unknown }>(import.meta.glob('/src/modules/gameplay/vehicles/catalogue.ts'))];
    const city = await bench.openCity(() => clock.now());
    roads = city;
    (city as unknown as { data: { points: { y: Float32Array } } }).data.points.y.fill(0);
    const map: ModuleSource = {
      manifest: { id: 'map', layer: 'engine', title: { tr: '', en: '' }, summary: '', provides: ['roads', 'signals', 'player', 'characters'], requires: ['entities'] },
      load: async () => ({ default: { init(ctx) {
        clock.now = () => ctx.time.elapsed;
        const figure = (look: unknown): unknown => ({ look, position: { x: 0, y: 0, z: 0 }, yaw: 0, visible: true, animation: 'idle', play() {}, hold() {}, dispose() {} });
        const services = { roads: city, signals: city.signals, player: ctx.services.get('entities').add(me as never), characters: { archetypes: new Map([['local-man', {}], ['police', {}]]), randomLook: () => ({}), create: figure } };
        for (const [name, service] of Object.entries(services)) ctx.services.provide(name as 'roads', service as never);
      } } satisfies GameModule }),
    };
    const more = Object.entries(manifests).map(([path, manifest]): ModuleSource => ({ manifest, load: code[path.replace('manifest.json', 'index.ts')]! }));
    yard = await openYard({ ground: [{ shape: 'box', center: [here.x, -1, here.z], halfExtents: [4000, 1, 4000] }], more: [map, ...more], catalogue: new Catalogue(cars, inTurn, () => {}) });
    const { vehicles } = yard, spawn = vehicles.spawn.bind(vehicles);
    vehicles.spawn = (id, at) => {
      const here = spawn(id, at), gone = (): void => void coming.delete(here);
      coming.add(here);
      here.then(gone, gone);
      return here;
    };
    wanted = yard.ctx.services.get('wanted') as unknown as Wanted;
    yard.ctx.settings.set('trafficDensity', 0.25);
  }, 120_000);
  afterAll(() => yard?.kernel.dispose());

  /** The player drives away; what do the police do in `seconds`? */
  async function chase(level: number, seconds: number, topSpeed: number): Promise<Record<string, string | number>> {
    const at = roads.nearest(here.x, here.z, { mode: 'car' })!, p = roads.sample({ edge: at.edge.id, direction: at.edge.lanesForward ? 1 : -1, lane: 0, s: at.edge.length / 2 });
    const car = await yard.vehicles.spawn(Object.values(cars).find((c) => c.class === 'coupe')!.id, { position: [p.x, 0.1, p.z], yaw: p.yaw, mode: 'dynamic', tags: ['owned', 'mission'] });
    me.vehicle = car;
    const run = yard.ctx.services.get('drivers').drive(car, { style: 'flee', topSpeed });
    const seen = new Set<string>(), stats = { near: 0, first: -1, units: 0, block: 0, heli: Infinity, flat: 0 };
    let cpu = 0, steps = 0;
    wanted.set(level);
    for (let t = 0; t < seconds; t += 0.25) {
      const c = process.cpuUsage();
      yard.run(0.25, () => {
        Object.assign(me.position, { x: car.position.x, y: car.position.y, z: car.position.z });
        Object.assign(me.velocity, { x: car.velocity.x, y: 0, z: car.velocity.z });
        me.yaw = car.yaw;
      }, 30);
      cpu += process.cpuUsage(c).user / 1000;
      steps += 7.5;
      await arrived();
      const hunters = [...yard.vehicles.all].filter((v) => v.tags.has('pursuit')), gap = (v: Vehicle): number => Math.hypot(v.position.x - car.position.x, v.position.z - car.position.z);
      for (const v of hunters) seen.add(v.def.id);
      const close = hunters.filter((v) => v.def.kind !== 'helicopter' && gap(v) < 30 && v.mode !== 'parked');
      if (close.length) stats.near += 0.25;
      if (close.length && stats.first < 0) stats.first = t;
      stats.units = Math.max(stats.units, hunters.length);
      stats.block += Number(wanted.dispatch.posts.some((x) => x.kind === 'block' && x.unit)) * 0.25;
      for (const v of hunters) if (v.def.kind === 'helicopter') stats.heli = Math.min(stats.heli, gap(v));
      if (!wanted.level) break;
    }
    const row = { 'first car near': `${stats.first} s`, 'within 30 m': `${stats.near} s`, 'most vehicles': stats.units, 'block stands': `${stats.block} s`, helicopter: stats.heli === Infinity ? '-' : `${stats.heli.toFixed(0)} m`, 'my car': car.health.toFixed(0), harm: me.harm.toFixed(0), state: `${wanted.level} ${wanted.phase}`, 'ms per frame': (cpu / steps).toFixed(2), kinds: [...seen].join(' ') };
    me.harm = 0;
    run.release();
    wanted.set(0);
    wanted.dispatch.dispose();
    me.vehicle = null;
    yard.vehicles.despawn(car);
    return row;
  }

  it('cars catch up, the helicopter finds its place, blocks are put up', async () => {
    const table: Record<string, Record<string, string | number>> = {};
    for (const level of [1, 2, 3, 4, 5]) table[level] = await chase(level, 60, 17);
    for (const [level, row] of Object.entries(table)) console.log(level, JSON.stringify(row));
    expect(Object.values(table).filter((row) => parseFloat(String(row['first car near'])) > 0).length).toBeGreaterThanOrEqual(1);
    // Two of the chases have one. While the police only search, it circles over the place where the suspect was last seen, not over the suspect.
    const over = Object.values(table).map((row) => parseFloat(String(row.helicopter))).filter(Number.isFinite);
    expect(over).toHaveLength(2);
    expect(Math.min(...over)).toBeLessThan(70);
  }, 200_000);

  it('a road block stands across the road ahead, and its spikes take the air out of the tyres', async () => {
    const at = roads.nearest(here.x, here.z, { mode: 'car' })!, p = roads.sample({ edge: at.edge.id, direction: at.edge.lanesForward ? 1 : -1, lane: 0, s: at.edge.length / 2 });
    Object.assign(me.position, { x: p.x, y: 0, z: p.z });
    const spot = blockAhead(roads, me.position, p.yaw, 150);
    expect(spot).not.toBeNull();
    const block = (await RoadBlock.raise(yard.ctx, spot!, false, yard.ctx.rng('test'), () => {}))!, cars = [...yard.vehicles.all].filter((v) => v.tags.has('pursuit'));
    expect(cars.length).toBeGreaterThan(0);
    for (const v of cars) expect(roads.nearest(v.position.x, v.position.z, { mode: 'car' })!.distance).toBeLessThan(spot!.width / 2);
    block.dispose();
    expect([...yard.vehicles.all].some((v) => v.tags.has('pursuit'))).toBe(false);

    const x = here.x + 60, z = here.z, strip = new SpikeStrip(yard.ctx, [x, 0, z - 20], 0, 5), car = await yard.vehicles.spawn('police-sedan', { position: [x, 0.1, z], yaw: 0, mode: 'dynamic' });
    car.place([x, 0.1, z], 0, [0, 0, -16]);
    yard.run(2.5, () => strip.update(1 / 60));
    console.log(`speed over the spikes: 58 km/h -> ${(car.speed * 3.6).toFixed(0)}, health ${car.health.toFixed(0)}`);
    // Never full health again until repaired: the mark of a flat tyre.
    expect(car.health).toBeLessThan(1000);
    expect(car.speed).toBeLessThan(9);
  }, 60_000);
});
