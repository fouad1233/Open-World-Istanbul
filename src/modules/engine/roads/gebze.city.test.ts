import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Route } from '@contracts';
import { NODE_FLAGS, openRoads } from '@kit/world/index.ts';
import pack from '../../../../worlds/istanbul/world.json' with { type: 'json' };
import { buildGraph } from './graph/build.ts';
import { Roads } from './index.ts';

const FILE = 'public/worlds/istanbul/roads.owc', LON = pack.metresPerDegree.lon, LAT = pack.metresPerDegree.lat;
const local = (lat: number, lon: number): { x: number; z: number } => ({ x: (lon - pack.origin[1]!) * LON, z: (pack.origin[0]! - lat) * LAT });
const KADIKOY = local(40.9905, 29.027), CAMPUS = local(40.80909, 29.36504);
/** Metres east of the origin where the second part of the map begins. */
const BORDER = 34 * 512;

describe.skipIf(!existsSync(FILE))('the way to Gebze', () => {
  let roads: Roads;
  beforeAll(async () => {
    const b = readFileSync(FILE);
    roads = new Roads(buildGraph(await openRoads(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer)), () => 0);
  }, 60_000);

  /** Kilometres on roads whose name fits, and the largest gap between two edges that follow each other. */
  function facts(route: Route): { on: (name: RegExp) => number; gap: number; step: number } {
    let gap = 0, step = 0, last: readonly number[] | null = null;
    for (const { edge, direction } of route.edges) {
      const p = roads.edge(edge).points, [a, b] = direction > 0 ? [p[0]!, p.at(-1)!] : [p.at(-1)!, p[0]!];
      if (last) [gap, step] = [Math.max(gap, Math.hypot(a[0] - last[0]!, a[2] - last[2]!)), Math.max(step, Math.abs(a[1] - last[1]!))];
      last = b;
    }
    return { on: (name) => route.edges.reduce((n, { edge }) => n + (name.test(roads.edge(edge).name) ? roads.edge(edge).length : 0), 0) / 1000, gap, step };
  }

  it('leads from Kadikoy to the gate of the campus without a gap', () => {
    const route = roads.route([KADIKOY.x, KADIKOY.z], [CAMPUS.x, CAMPUS.z], { mode: 'car' })!, { gap, step } = facts(route), minutes = roads.router.cost / 60;
    // 35 km as the crow flies; the real navigation says 45 km, and 40 minutes on an empty road.
    expect(route.length / 1000).toBeGreaterThan(38);
    expect(route.length / 1000).toBeLessThan(52);
    expect(minutes).toBeGreaterThan(25);
    expect(minutes).toBeLessThan(60);
    expect(gap).toBeLessThan(0.1);
    expect(step).toBeLessThan(0.05);
  });

  it('goes on the D-100 and on the motorway', () => {
    // Between two places on each road, one on either side of the border.
    const d100 = roads.route(...ends(local(40.9345, 29.14), local(40.8335, 29.33)))!, motorway = roads.route(...ends(local(40.9955, 29.15), local(40.9385, 29.33)))!;
    for (const [route, name] of [[d100, /D-?100|E-?5|Ankara|Yan ?yol/i], [motorway, /Anadolu Otoyolu|O-?4|TEM/i]] as const) {
      expect(route.edges.some(({ edge }) => roads.edge(edge).points.some((p) => p[0] === BORDER))).toBe(true);
      expect(facts(route).gap).toBeLessThan(0.1);
      expect(facts(route).on(name)).toBeGreaterThan(0.6 * route.length / 1000);
    }
    expect(d100.length / 1000).toBeLessThan(27);
    expect(motorway.length / 1000).toBeLessThan(22);
  });

  it('has no dead ends left where the map once stopped', () => {
    const { nodes, edges } = roads.data, touching = new Map<number, number>();
    for (let e = 0; e < edges.count; e++) for (const n of [edges.from[e]!, edges.to[e]!]) if (nodes.xz[n * 2] === BORDER) touching.set(n, (touching.get(n) ?? 0) + 1);
    const inside = [...touching].filter(([n]) => nodes.xz[n * 2 + 1]! > 4 * 512);
    expect(inside.length).toBeGreaterThan(150);
    expect(inside.filter(([n, count]) => count < 2 || (nodes.flags[n]! & NODE_FLAGS.worldEdge) !== 0)).toEqual([]);
  });
});

const ends = (a: { x: number; z: number }, b: { x: number; z: number }): [[number, number], [number, number], { mode: 'car' }] => [[a.x, a.z], [b.x, b.z], { mode: 'car' }];
