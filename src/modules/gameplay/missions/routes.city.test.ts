import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { MissionDef, RoadGraphService, TileKey, Vec3, VehicleDef } from '@contracts';
import '@contracts/ext/missions.ts';
import { GROUND, openFar, openRoads, openTile, TILE_SIZE, type RoadData } from '@kit/world/index.ts';
import pack from '../../../../worlds/istanbul/world.json' with { type: 'json' };
import { layOut, medalTimes } from './race/lay-out.ts';
import { timeFor } from './race/track.ts';
import { play } from './stage/play.ts';

/** The real map: do races and jobs lie on real roads and real water? */
const MAP = 'public/worlds/istanbul';
const missions = Object.values(import.meta.glob<MissionDef[]>('/src/content/missions/*/index.ts', { eager: true, import: 'default' })).flat();
const vehicles = import.meta.glob<VehicleDef>('/src/content/vehicles/*/index.ts', { import: 'default' });
const roadModule = import.meta.glob<{ Roads: new (d: unknown, now: () => number) => RoadGraphService }>('/src/modules/engine/roads/index.ts');
const building = import.meta.glob<{ buildGraph(d: RoadData, lights?: unknown): unknown }>('/src/modules/engine/roads/graph/build.ts');
const queries = import.meta.glob<Record<string, never>>('/src/modules/engine/world/{far-grid,ground-queries}.ts');

const file = (name: string): ArrayBuffer => {
  const b = readFileSync(`${MAP}/${name}`);
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer;
};
const local = ([lat, lon]: readonly [number, number, ...unknown[]]): Vec3 => [(lon - pack.origin[1]!) * pack.metresPerDegree.lon, 0, (pack.origin[0]! - lat) * pack.metresPerDegree.lat];

describe.skipIf(!existsSync(`${MAP}/roads.owc`))('on the real map', () => {
  let roads: RoadGraphService, far: { ground(x: number, z: number): number; height(x: number, z: number): number };
  const wet = (x: number, z: number): boolean => GROUND[far.ground(x, z)]!.surface === 'water';

  beforeAll(async () => {
    const [{ Roads }, { buildGraph }] = await Promise.all([Object.values(roadModule)[0]!(), Object.values(building)[0]!()]);
    roads = new Roads(buildGraph(await openRoads(file('roads.owc'))), () => 0);
    const entry = Object.entries(queries).find(([k]) => k.includes('far-grid'))![1], FarGrid = (await entry() as unknown as { FarGrid: new (d: unknown) => typeof far }).FarGrid;
    far = new FarGrid(await openFar(file('far.owc')));
  }, 60000);

  /** Outlines of the buildings of one tile, from the detailed map. */
  const index = JSON.parse(readFileSync(`${MAP}/index.json`, 'utf8')) as { poiTypes: string[] };
  async function blocked(x: number, z: number): Promise<boolean> {
    const key = `${Math.floor(x / TILE_SIZE)}_${Math.floor(z / TILE_SIZE)}` as TileKey;
    if (!existsSync(`${MAP}/tiles/${key}.owt`)) return false;
    const { buildings: b, x: tx, z: tz } = await openTile({ key, bytes: file(`tiles/${key}.owt`), poiTypes: index.poiTypes, patches: [], clears: [] } as never);
    const px = x - tx, pz = z - tz;
    for (let p = 0; p < b.count; p++) {
      let inside = false;
      for (let r = b.polyStart[p]!; r < b.polyStart[p + 1]!; r++) {
        for (let v = b.ringStart[r]!, w = b.ringStart[r + 1]! - 1; v < b.ringStart[r + 1]!; w = v++) {
          const ax = b.xz[v * 2]!, az = b.xz[v * 2 + 1]!, bx = b.xz[w * 2]!, bz = b.xz[w * 2 + 1]!;
          if (az > pz !== bz > pz && px < ((bx - ax) * (pz - az)) / (bz - az) + ax) inside = !inside;
        }
      }
      if (inside) return true;
    }
    return false;
  }

  /** Closest place beside a street that is neither house nor water. */
  async function freeNear(x: number, z: number): Promise<string> {
    for (let d = 0; d < 150; d += 3) for (let a = 0; a < 12; a++) {
      const q = [x + d * Math.cos(a * 0.524), z + d * Math.sin(a * 0.524)] as const, hit = roads.nearest(...q, { maxDistance: 30 });
      if (hit && hit.distance > hit.edge.width / 2 + 0.8 && hit.distance < hit.edge.width / 2 + 6 && !wet(...q) && !(await blocked(...q))) return `${place({ x: q[0], z: q[1] })} ${hit.edge.name}`;
    }
    return 'nothing';
  }

  for (const def of missions.filter((d) => d.course)) {
    const course = def.course!;
    it(`${course.id} can be raced`, async () => {
      const { track, checks } = layOut(course, local, roads), { physics } = await vehicles[`/src/content/vehicles/${course.vehicle}/index.ts`]!();
      const best = timeFor(track.speeds(physics)) / course.pace, gold = medalTimes(best).gold;
      const straight = course.via.slice(1).reduce((n, p, i) => n + Math.hypot(local(p)[0] - local(course.via[i]!)[0], local(p)[2] - local(course.via[i]!)[2]), 0);
      const out = { x: 0, y: 0, z: 0, yaw: 0 }, before = { ...out };
      const sharp: string[] = [], dry: string[] = [];
      for (let s = 8; s < track.length - 8; s += 8) {
        track.at(s - 8, 0, before);
        track.at(s, 0, out);
        const turn = Math.abs(Math.atan2(Math.sin(out.yaw - before.yaw), Math.cos(out.yaw - before.yaw)));
        if (course.kind === 'road' && turn > 2.7) sharp.push(place(out));
        if (course.kind === 'water' && !(wet(out.x, out.z) && far.height(out.x, out.z) < -1)) dry.push(place(out));
      }
      if (process.env.MISSIONS_PRINT) console.log(`COURSE ${course.id}: ${(track.length / 1000).toFixed(2)} km, straight ${(straight / (course.kind === 'road' ? 1000 : 1000)).toFixed(2)}, ${checks.length} checks, gold ${gold.toFixed(0)} s, ${((track.length / gold) * 3.6).toFixed(0)} km/h ${sharp.length ? `TURNS ${sharp.join(' ')}` : ''} ${dry.length ? `DRY ${dry[0]} ${dry.at(-1)} (${dry.length})` : ''}`);
      expect(dry).toEqual([]);
      expect(sharp).toEqual([]);
      if (course.kind === 'road') expect(track.length).toBeLessThan(straight * (course.laps ?? 1) * 3.1);
      expect(gold).toBeGreaterThan(50);
      expect(gold).toBeLessThan(900);
      for (const c of course.rivals) expect(Object.keys(vehicles)).toContain(`/src/content/vehicles/${c}/index.ts`);
    });
  }

  /** Prints places on the right carriageways, so that a new course does not wander through half the city: `MISSIONS_TUNE=race-walls`. */
  it.runIf(process.env.MISSIONS_TUNE)('finds better places', () => {
    for (const { course } of missions as Array<{ course: MissionDef['course'] }>) {
      if (course?.kind !== 'road' || (process.env.MISSIONS_TUNE !== 'all' && process.env.MISSIONS_TUNE !== course.id)) continue;
      const options = course.via.map((v) => {
        const [x, , z] = local(v);
        return [...roads.edgesNear(x, z, 160)].filter((e) => roads.allows(e, 'car') || course.paths).map((id) => {
          const points = roads.edge(id).points, p = points.reduce((a, b) => (Math.hypot(b[0] - x, b[2] - z) < Math.hypot(a[0] - x, a[2] - z) ? b : a));
          const minor = ['service', 'living', 'residential'].includes(roads.edge(id).class) ? 40 : 0;
          return { p, cost: Math.hypot(p[0] - x, p[2] - z) + minor };
        }).sort((a, b) => a.cost - b.cost).slice(0, 9);
      });
      let best = options[0]!.map((o) => ({ cost: o.cost, chain: [o.p] }));
      for (const next of options.slice(1)) {
        best = next.map((o) => best.map((b) => {
          const from = b.chain.at(-1)!, way = roads.route([from[0], from[2]], [o.p[0], o.p[2]], { mode: 'car' }) ?? (course.paths ? roads.route([from[0], from[2]], [o.p[0], o.p[2]], { mode: 'foot' }) : null);
          return { cost: way ? b.cost + way.length + o.cost : Infinity, chain: [...b.chain, o.p] };
        }).sort((a, b) => a.cost - b.cost)[0]!);
      }
      const win = best.sort((a, b) => a.cost - b.cost)[0]!;
      console.log(`TUNE ${course.id} ${(win.cost / 1000).toFixed(2)} km: via: [${win.chain.map((p) => `[${place({ x: p[0], z: p[2] }).replace(',', ', ')}]`).join(', ')}]`);
    }
  }, 200000);

  type Spot = readonly [number, number];
  const content = import.meta.glob<{ JUMPS?: ReadonlyArray<{ id: string; from: Spot; ramp: Spot; headingDeg: number }>; PLACES?: ReadonlyArray<{ name: { tr: string }; at: Spot }> }>('/src/content/missions/{challenges/index,jobs/places}.ts', { eager: true });
  const lists = Object.values(content), bend = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

  for (const j of lists.flatMap((l) => l.JUMPS ?? [])) {
    it(`${j.id}: straight run-up, room to land`, () => {
      if (process.env.MISSIONS_PRINT) straightNear(j);
      const [x, , z] = local(j.from), [u, , v] = local(j.ramp), run = Math.hypot(u - x, v - z), way = Math.atan2(x - u, z - v);
      expect(run).toBeGreaterThan(70);
      expect(bend(way, (-j.headingDeg * Math.PI) / 180)).toBeLessThan(0.12);
      // The middle of a road all the way from the start to 70 metres behind the ramp.
      for (let d = 0; d < run + 70; d += 10) expect(roads.nearest(x - Math.sin(way) * d, z - Math.cos(way) * d, { mode: 'car' })!.distance).toBeLessThan(8);
    });
  }

  /** Looks for a street of 190 m without a bend. */
  function straightNear(j: { id: string; from: Spot; headingDeg: number }): void {
    const [x, , z] = local(j.from);
    let best: { score: number; text: string } | null = null;
    for (const id of roads.edgesNear(x, z, 1500)) {
      const e = roads.edge(id);
      if (!roads.allows(id, 'car') || e.bridge || e.tunnel || e.length < 200 || e.width < 5) continue;
      for (let s = 5; s < e.length - 195; s += 10) {
        const at = (d: number) => ({ ...roads.sample({ edge: id, direction: 1, lane: 0, s: s + d }) }), a = at(0), way = [40, 80, 120, 150, 190].map((d) => at(d));
        if (way.some((w) => bend(Math.atan2(a.x - w.x, a.z - w.z), a.yaw) > 0.02)) continue;
        const back = e.lanesForward === 0, drop = (a.y - way[4]!.y) * (back ? -1 : 1), score = e.width * 2 + drop * 1.5 - Math.hypot(a.x - x, a.z - z) / 60, from = back ? at(190) : a, ramp = back ? at(80) : at(110);
        if (!best || score > best.score) best = { score, text: `from: [${place(from)}], ramp: [${place(ramp)}], headingDeg: ${(((-Math.atan2(from.x - ramp.x, from.z - ramp.z) * 180) / Math.PI + 360) % 360).toFixed(0)}, // ${e.name} ${e.width} m, falls ${drop.toFixed(1)}` };
      }
    }
    console.log(`JUMP ${j.id}: ${best?.text}`);
  }

  it('all places people want to go to lie at a street', () => {
    for (const p of lists.flatMap((l) => l.PLACES ?? [])) expect(roads.nearest(local(p.at)[0], local(p.at)[2], { mode: 'car' })!.distance, p.name.tr).toBeLessThan(80);
  });

  /** Where the fake city sends the player is where the script wants them, before anything is moved to a lane. */
  it('nobody is sent into a house, and boats stay on the water', async () => {
    const wrong: string[] = [];
    for (const def of missions.filter((d) => !d.course)) {
      const goals = new Map<string, { at: Vec3; boat: boolean }>();
      let n = 0;
      await play(def, () => (def.id === 'tavla' ? n++ % 3 : 0), (_, m, game) => {
        for (const w of m.waiting) {
          const at = w.at?.(), boat = game.player.vehicle?.def.kind === 'boat';
          // Cars are led to a lane; people hired in the street are placed by the road graph.
          if (at && (w.kind === 'use' || (w.kind === 'goto' && (boat || !game.player.vehicle))) && !(def.id === 'job-simit')) goals.set(at.join(), { at, boat });
        }
      });
      for (const { at: [x, , z], boat } of goals.values()) if (boat ? !wet(x, z) || far.height(x, z) > -2 : wet(x, z) || (await blocked(x, z))) wrong.push(`${def.id} ${place({ x, z })}${boat ? ' boat' : ` better ${await freeNear(x, z)}`}`);
    }
    expect(wrong).toEqual([]);
  }, 60000);

  for (const def of missions.filter((d) => d.start)) {
    it(`${def.id} starts at a place one can stand`, async () => {
      const [x, , z] = local(def.start!.at);
      const [lat, lon] = def.start!.at, { west, south, east, north } = pack.bounds;
      expect(lat > south && lat < north && lon > west && lon < east).toBe(true);
      if (process.env.MISSIONS_PRINT && (await blocked(x, z) || wet(x, z) || !roads.nearest(x, z, { maxDistance: 60 }))) {
        console.log(`START ${def.id}: ${def.start!.at.join()} -> ${await freeNear(x, z)}`);
      }
      expect(await blocked(x, z)).toBe(false);
      if (!wet(x, z)) expect(roads.nearest(x, z, { maxDistance: 60 })).not.toBeNull();
    });
  }
});

const place = (p: { x: number; z: number }): string => `${(pack.origin[0]! - p.z / pack.metresPerDegree.lat).toFixed(5)},${(pack.origin[1]! + p.x / pack.metresPerDegree.lon).toFixed(5)}`;
