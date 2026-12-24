import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { RoadGraphService } from '@contracts';
import type { RoadArrays } from '@contracts/ext/roads.ts';
import { SeededRng } from '@core';
import type { RoadData } from '@kit/world/index.ts';
import { openRoads } from '@kit/world/index.ts';
import pack from '../../../../../worlds/istanbul/world.json' with { type: 'json' };
import { blockAhead, laneTowards } from '../places.ts';
import { Pursuit, type Outcome, type Plan } from './pursuit.ts';

const FILE = 'public/worlds/istanbul/roads.owc';
const roadModule = import.meta.glob<{ Roads: new (data: RoadArrays, now: () => number) => RoadGraphService }>('/src/modules/engine/roads/index.ts'), graph = import.meta.glob<{ buildGraph(d: RoadData): RoadArrays }>('/src/modules/engine/roads/graph/build.ts');
const local = (lat: number, lon: number): { x: number; z: number } => ({ x: (lon - pack.origin[1]!) * pack.metresPerDegree.lon, z: (pack.origin[0]! - lat) * pack.metresPerDegree.lat });
const PLACES = { Taksim: local(41.0369, 28.985), 'Kadıköy': local(40.9906, 29.0263), 'Fatih': local(41.0195, 28.9478), Levent: local(41.0782, 29.0129) };
const SEEDS = 5;

describe.skipIf(!existsSync(FILE))('chases on the real road net', () => {
  let roads: RoadGraphService;
  beforeAll(async () => {
    const [{ Roads }, { buildGraph }] = await Promise.all([Object.values(roadModule)[0]!(), Object.values(graph)[0]!()]), bytes = readFileSync(FILE);
    roads = new Roads(buildGraph(await openRoads(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer)), () => 0);
  }, 60_000);

  const chases = (level: number, plan: Plan): Outcome[] => Object.entries(PLACES).flatMap(([name, at]) => Array.from({ length: SEEDS }, (_, i) => new Pursuit(roads, at, plan, new SeededRng(`${name}/${plan}/${level}/${i}`)).run(level)));
  const share = (list: Outcome[], result: Outcome['result']): number => list.filter((o) => o.result === result).length / list.length;
  const mean = (list: number[]): number => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : NaN);

  it('every star can be escaped by car; parking in the open is a bad idea from four stars on', () => {
    const table: Record<string, Record<string, string>> = {}, least: Array<[string, number, number]> = [];
    for (let level = 1; level <= 5; level++) {
      const row: Record<string, string> = {};
      for (const plan of ['drives', 'drives and hides'] as const) {
        const all = chases(level, plan), free = all.filter((o) => o.result === 'escaped');
        row[plan] = `${Math.round(share(all, 'escaped') * 100)} % in ${mean(free.map((o) => o.seconds)).toFixed(0)} s, ${mean(all.map((o) => o.searches)).toFixed(1)} searches`;
        least.push([`${level} stars, ${plan}`, share(all, 'escaped'), plan === 'drives' ? 0.6 : [0, 0.9, 0.9, 0.4, 0.15, 0.05][level]!]);
      }
      table[`${level} stars`] = row;
    }
    console.table(table);
    for (const [name, is, wanted] of least) expect(is, name).toBeGreaterThanOrEqual(wanted);
  }, 120_000);

  it('standing still ends in handcuffs, running through alleys does not have to', () => {
    const table: Record<string, Record<string, string>> = {};
    for (const level of [2, 1]) {
      const still = chases(level, 'stands'), run = chases(level, 'runs');
      table[`${level} stars`] = { 'stands: arrested': `${share(still, 'arrested') * 100} % after ${mean(still.filter((o) => o.result === 'arrested').map((o) => o.seconds)).toFixed(0)} s`, 'runs: escaped': `${share(run, 'escaped') * 100} % in ${mean(run.filter((o) => o.result === 'escaped').map((o) => o.seconds)).toFixed(0)} s` };
      if (level === 1) console.table(table);
      expect(share(still, 'arrested')).toBeGreaterThan(0.6);
      expect(mean(still.filter((o) => o.result === 'arrested').map((o) => o.seconds))).toBeLessThan(70);
      expect(share(run, 'escaped')).toBeGreaterThan(0.4);
    }
  }, 120_000);

  it('finds streets for patrol cars and road blocks ahead', () => {
    const rng = new SeededRng('spots');
    let blocks = 0;
    for (const at of Object.values(PLACES)) {
      const lane = laneTowards(roads, at, 110, 230, rng, () => false)!, d = Math.hypot(lane.position[0] - at.x, lane.position[2] - at.z);
      expect(d).toBeGreaterThan(109);
      expect(d).toBeLessThan(231);
      const p = roads.sample({ edge: lane.edge, direction: 1, lane: 0, s: 1 });
      const spot = blockAhead(roads, { x: p.x, y: p.y, z: p.z }, p.yaw, 150);
      if (!spot) continue;
      blocks++;
      expect(roads.nearest(spot.x, spot.z, { mode: 'car' })!.distance).toBeLessThan(1);
      expect(Math.hypot(spot.x - p.x, spot.z - p.z)).toBeGreaterThan(40);
    }
    expect(blocks).toBeGreaterThan(1);
  });
});
