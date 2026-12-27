/** For tests in Node: the real road net of the city and a player who stands still while traffic runs around him. */
import { existsSync, readFileSync } from 'node:fs';
import type { RoadEdge, RoadGraphService, VehicleManifest } from '@contracts';
import type { RoadArrays, SignalService } from '@contracts/ext/roads.ts';
import { SeededRng } from '@core';
import type { RoadData } from '@kit/world/index.ts';
import { openRoads } from '@kit/world/index.ts';
import { pickVehicle, type Ground } from './fleet/mix.ts';
import { Spawner, type Scene } from './fleet/spawner.ts';
import { Net } from './net/net.ts';
import { nose, temperOf, type Agent, type Obstacle } from './sim/agent.ts';
import { TrafficSim } from './sim/traffic-sim.ts';
import pack from '../../../../worlds/istanbul/world.json' with { type: 'json' };

type RoadsModule = { Roads: new (data: RoadArrays, now: () => number) => RoadGraphService & { signals: SignalService } };
const roadModule = import.meta.glob<RoadsModule>('/src/modules/engine/roads/index.ts'), building = import.meta.glob<{ buildGraph(d: RoadData, lights?: unknown): RoadArrays }>('/src/modules/engine/roads/graph/build.ts');
const lights = import.meta.glob<{ default: unknown }>('/src/modules/engine/roads/data/lights.json');
type SlotModule = { kerbSlots(roads: RoadGraphService, edge: RoadEdge, ground: { at(x: number, z: number): string; height(x: number, z: number, top: number): number }, share: number, avoid: [], out: Array<{ x: number; z: number }>): void };
const slotModule = import.meta.glob<SlotModule>('/src/modules/gameplay/parking/slots.ts');
export const catalogue = Object.values(import.meta.glob<VehicleManifest>('/src/content/vehicles/*/vehicle.json', { eager: true, import: 'default' }));

export const FILE = 'public/worlds/istanbul/roads.owc';
export const hasMap = existsSync(FILE);

const first = <T>(modules: Record<string, () => Promise<T>>): Promise<T> => Object.values(modules)[0]();

export async function openCity(now: () => number): Promise<RoadGraphService & { signals: SignalService }> {
  const [{ Roads }, { buildGraph }, posts] = await Promise.all([first(roadModule), first(building), first(lights)]);
  const bytes = readFileSync(FILE);
  const data = await openRoads(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer);
  return new Roads(buildGraph(data, posts.default), now);
}

export function toLocal(lat: number, lon: number): { x: number; z: number } {
  const [lat0, lon0] = pack.origin as [number, number], scale = pack.metresPerDegree;
  return { x: (lon - lon0) * scale.lon, z: (lat0 - lat) * scale.lat };
}

export class StreetCorner {
  readonly net: Net;
  readonly sim: TrafficSim;
  readonly spawner: Spawner;
  readonly scene: Scene;
  readonly ids = new Map<Agent, VehicleManifest>();
  readonly report = { pairs: 0, checks: 0, removedStuck: 0, longest: 0, km: 0, seconds: 0, cpu: 0, reasons: {} as Record<string, number> };
  readonly speeds = new Map<string, { metres: number; seconds: number }>();
  readonly touching = new Map<string, number>();
  readonly #rng: SeededRng;
  readonly #ground: Ground;
  #survey = 0;
  readonly #parked = new Map<number, Array<{ s: number; u: number }>>();

  constructor(roads: RoadGraphService & { signals: SignalService }, at: { x: number; z: number }, hour: number, seed = 1, cap = 60) {
    this.#rng = new SeededRng(seed);
    this.net = new Net(roads, roads.signals);
    this.sim = new TrafficSim(this.net, this.#rng);
    this.spawner = new Spawner(this.net, this.sim, this.#rng);
    this.scene = { ...at, vx: 0, vz: 0, hour, setting: 1, cap, life: () => 1.2, sees: (x, _, z) => z < at.z && Math.hypot(x - at.x, z - at.z) < 180 };
    this.#ground = { wealth: 0, industry: false, hour };
  }

  /** Cars at every kerb where one could stand, more than there are in the game; ground and pavement are not looked at. */
  async park(share: number): Promise<number> {
    const { kerbSlots } = await first(slotModule), { roads } = this.net, at = { x: 0, y: 0, z: 0, tx: 0, tz: 0, slope: 0 };
    let n = 0;
    for (const id of roads.edgesNear(this.scene.x, this.scene.z, 500)) {
      if (!roads.allows(id, 'car')) continue;
      const edge = roads.edge(id), slots: Array<{ x: number; z: number }> = [];
      kerbSlots(roads, edge, { at: () => 'sidewalk', height: (_x, _z, top) => top - 1.2 }, share, [], slots);
      for (const arc of [this.net.arc(id * 2), this.net.arc(id * 2 + 1)]) {
        const list = slots.map(({ x, z }) => {
          let best = { s: 0, u: 0 }, least = Infinity;
          for (let s = 0; s < arc.length; s += 0.5) {
            this.net.at(arc, s, 0, at);
            const d = Math.hypot(x - at.x, z - at.z);
            if (d < least) [best, least] = [{ s, u: -(x - at.x) * at.tz + (z - at.z) * at.tx }, d];
          }
          return best;
        });
        if (list.length) this.#parked.set(arc.id, list);
      }
      n += slots.length;
    }
    this.sim.look = (a, reach) => {
      let seen: Obstacle | null = null;
      if (a.turn) return null;
      for (const { s, u } of this.#parked.get(a.arc.id) ?? []) {
        const gap = s - 2.2 - a.s - nose(a);
        if (gap > reach || s + 2.2 < a.s || Math.abs(u - a.u) > a.body.width / 2 + 0.98 || (seen && seen.gap < gap)) continue;
        seen = { gap, speed: 0, u, half: 0.88, length: 4.4, alive: false, polite: false };
      }
      return seen;
    };
    return n;
  }

  /** `each` runs after every step, the clock is `sim.time`. */
  run(seconds: number, dt = 1 / 30, each?: () => void): void {
    const { sim, scene, spawner, report } = this;
    for (let i = 0; i < seconds / dt; i++) {
      if ((this.#survey -= dt) <= 0) {
        this.#survey = 0.5;
        spawner.survey(scene);
        const start = sim.time < 1;
        for (let k = 0; k < (start ? 80 : 2) && sim.agents.size < spawner.wanted; k++) this.#one(start);
        for (const a of [...sim.agents]) {
          if (!spawner.gone(scene, a)) continue;
          if (a.stuck > 30) report.removedStuck++;
          sim.remove(a);
          this.ids.delete(a);
        }
        this.#watch();
      }
      const t = performance.now();
      sim.step(dt);
      report.cpu += performance.now() - t;
      report.seconds += dt;
      for (const a of sim.agents) {
        report.longest = Math.max(report.longest, a.stuck);
        const key = a.arc.edge.class, s = this.speeds.get(key) ?? { metres: 0, seconds: 0 };
        s.metres += a.v * dt;
        s.seconds += dt;
        report.km += (a.v * dt) / 1000;
        this.speeds.set(key, s);
        if (a.stuck > 8) report.reasons[a.reason] = (report.reasons[a.reason] ?? 0) + dt;
      }
      each?.();
    }
  }

  #one(anywhere: boolean): void {
    const place = this.spawner.find(this.scene, 4.5, anywhere), arc = place && this.net.arc(place.arc), v = arc && pickVehicle(catalogue, arc, this.#ground, this.#rng);
    if (!place || !arc || !v) return;
    const { length, width } = v.dimensions, slim = v.kind === 'bike';
    const a = this.sim.add({ ...place, top: 60, body: { length, width, wheelbase: length * 0.6, slim }, temper: temperOf(this.#rng, slim ? 'courier' : v.class === 'taxi' ? 'taxi' : length > 7 ? 'heavy' : 'car') });
    this.ids.set(a, v);
  }

  /** Pairs of cars that overlap, twice a second. */
  #watch(): void {
    const list = [...this.sim.agents], { report } = this;
    report.checks++;
    for (let i = 0; i < list.length; i++) {
      for (let k = i + 1; k < list.length; k++) {
        const a = list[i], b = list[k];
        if (Math.abs(a.fx - b.fx) + Math.abs(a.fz - b.fz) > 22 || Math.abs(a.y - b.y) > 3 || !overlap(a, b)) continue;
        report.pairs++;
        const key = `${a.id}/${b.id}`;
        this.touching.set(key, (this.touching.get(key) ?? 0) + 0.5);
      }
    }
  }
}

/** Do the two rectangles overlap, with 10 cm of grace? */
export function overlap(a: Agent, b: Agent): boolean {
  const cx = (b.fx + b.rx - a.fx - a.rx) / 2, cz = (b.fz + b.rz - a.fz - a.rz) / 2;
  for (const [p, q] of [[a, b], [b, a]]) {
    const s = Math.sin(p.yaw), c = Math.cos(p.yaw), cross = Math.abs(Math.cos(p.yaw - q.yaw)), skew = Math.abs(Math.sin(p.yaw - q.yaw));
    if (Math.abs(cx * c - cz * s) > p.body.width / 2 + (q.body.width * cross + q.body.length * skew) / 2 - 0.1) return false;
    if (Math.abs(cx * s + cz * c) > p.body.length / 2 + (q.body.length * cross + q.body.width * skew) / 2 - 0.1) return false;
  }
  return true;
}
