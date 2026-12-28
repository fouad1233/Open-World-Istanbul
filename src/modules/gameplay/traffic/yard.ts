/** For tests in Node: the traffic of the real road net with real vehicles and physics on a flat test yard. */
import type { ColliderShape, EntityRef, GameContext, GameModule, Vec3, VehicleDef, VehicleService } from '@contracts';
import type { DriverService } from '@contracts/ext/drivers.ts';
import type { ModuleSource } from '@core';
import { openCity } from './bench.ts';
import manifest from './manifest.json' with { type: 'json' };

/** Test world of the `vehicles` module, loaded by path: modules do not import each other. */
export interface TestYard {
  kernel: { dispose(): void };
  ctx: GameContext;
  vehicles: VehicleService;
  run(seconds: number, each?: () => void): void;
  person(kind: 'player' | 'npc', at?: Vec3): EntityRef;
}
interface YardModule { SEDAN: VehicleDef; MOTO: VehicleDef; openYard(o: { ground: readonly ColliderShape[]; more: readonly ModuleSource[] }): Promise<TestYard> }
// By their names in constants: this module does not provide the real ones.
const ROADS = 'roads', SIGNALS = 'signals', PLAYER = 'player', CHARACTERS = 'characters';
const yardModule = import.meta.glob<YardModule>('/src/modules/gameplay/vehicles/yard.ts');

export interface TrafficYard { yard: TestYard; me: EntityRef; drivers: DriverService; roads: Awaited<ReturnType<typeof openCity>> }

/** `half` = metres from `here` to the edge of the yard. The first cars arrive within some seconds: let it run a little. */
export async function openTrafficYard(here: { x: number; z: number }, half = 2500): Promise<TrafficYard> {
  const clock = { now: () => 0 };
  let me: EntityRef | null = null;
  const { openYard, SEDAN, MOTO } = await Object.values(yardModule)[0]();
  Object.assign(SEDAN, { traffic: 1 });
  Object.assign(MOTO, { traffic: 0.15 });
  const roads = await openCity(() => clock.now());
  // The test world is flat, so its streets are.
  (roads as unknown as { data: { points: { y: Float32Array } } }).data.points.y.fill(0);
  const map: ModuleSource = {
    manifest: { id: 'roads', layer: 'engine', title: { tr: '', en: '' }, summary: '', provides: ['roads', 'signals', 'player', 'characters'], requires: ['entities'] },
    load: async () => ({ default: { init(ctx) {
      clock.now = () => ctx.time.elapsed;
      ctx.services.provide(ROADS, roads);
      ctx.services.provide(SIGNALS, roads.signals);
      const spot = roads.nearest(here.x, here.z, { mode: 'car' })!.point;
      const who = { id: 0, kind: 'player', position: { x: spot[0] + 9, y: spot[1], z: spot[2] + 9 }, velocity: { x: 0, y: 0, z: 0 }, yaw: 0, radius: 0.3, alive: true, tags: new Set(), vehicle: null, harm: 0, damage(i: { amount: number }) { this.harm += i.amount; } };
      me = ctx.services.get('entities').add(who as never) as never;
      ctx.services.provide(PLAYER, who as never);
      const figure = (look: unknown): unknown => ({ look, position: { x: 0, y: 0, z: 0 }, yaw: 0, visible: true, animation: 'idle', play() {}, dispose() {} });
      ctx.services.provide(CHARACTERS, { archetypes: new Map([['local-man', {}]]), randomLook: () => ({}), create: figure } as never);
    } } satisfies GameModule }),
  };
  const traffic = { manifest: manifest as ModuleSource['manifest'], load: () => import('./index.ts') };
  const yard = await openYard({ ground: [{ shape: 'box', center: [here.x, -1, here.z], halfExtents: [half, 1, half] }], more: [map, traffic] });
  return { yard, me: me!, drivers: yard.ctx.services.get('drivers'), roads };
}
