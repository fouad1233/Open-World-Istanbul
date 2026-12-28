import { existsSync, readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { RoadData } from '@kit/world/index.ts';
import { NODE_FLAGS, openRoads, ROAD_CLASSES, ROAD_FLAGS } from '@kit/world/index.ts';
import { SeededRng } from '@core/math/index.ts';
import { drivable, head, walkable } from './graph/arcs.ts';
import lights from './data/lights.json' with { type: 'json' };
import { buildGraph } from './graph/build.ts';
import { NO_ROADS, Roads } from './index.ts';
import { arcCost, turnCost } from './routing/cost.ts';
import { Heap } from './routing/heap.ts';
import { carTable, footTable } from './routing/landmarks.ts';
import { SLACK } from './routing/router.ts';
import { agree } from './signals/plan.ts';

const PRIMARY = ROAD_CLASSES.indexOf('primary'), RESIDENTIAL = ROAD_CLASSES.indexOf('residential'), BOTH = ROAD_FLAGS.cars | ROAD_FLAGS.pedestrians;

/** A primary road along x that crosses a residential street along z at the origin, with a light; a bridge 8 m above runs 3 m beside the primary. */
function crossroads(): RoadData {
  const nodes = [[0, 0], [-200, 0], [200, 0], [0, -200], [0, 200], [-200, 3], [200, 3]], edges: Array<[from: number, to: number, cls: number, f: number, b: number, width: number, flags: number, y: number]> = [
    [1, 0, PRIMARY, 2, 2, 13.6, BOTH, 0], [0, 2, PRIMARY, 2, 2, 13.6, BOTH, 0], [3, 0, RESIDENTIAL, 0, 1, 3.4, BOTH, 0], [0, 4, RESIDENTIAL, 1, 1, 6, BOTH, 0], [5, 6, PRIMARY, 2, 0, 7.2, ROAD_FLAGS.cars | ROAD_FLAGS.bridge, 8],
  ];
  const col = (k: number): number[] => edges.map((e) => e[k]);
  return {
    nodes: { count: 7, xz: Float32Array.from(nodes.flat()), flags: Uint8Array.from([NODE_FLAGS.signals, 0, 0, 0, 0, 0, 0]) },
    edges: {
      count: 5, from: Uint32Array.from(col(0)), to: Uint32Array.from(col(1)), class: Uint8Array.from(col(2)), lanesForward: Uint8Array.from(col(3)), lanesBackward: Uint8Array.from(col(4)), width: Float32Array.from(col(5)),
      flags: Uint8Array.from(col(6)), speed: new Uint8Array(5).fill(50), name: new Uint32Array(5), osm: new Uint32Array(5), start: Uint32Array.from([0, 2, 4, 6, 8, 10]),
    },
    points: { count: 10, xz: Float32Array.from(edges.flatMap((e) => [...nodes[e[0]], ...nodes[e[1]]])), y: Float32Array.from(edges.flatMap((e) => [e[7], e[7]])) },
    names: [''],
  };
}

describe('small crossroads', () => {
  const roads = new Roads(buildGraph(crossroads()), () => 0);

  it('drives on the right, lane 0 beside the centreline', () => {
    const w = roads.laneWidth(0);
    expect(w).toBeCloseTo(3.3, 5);
    // To the east: right is south, +z.
    expect(roads.sample({ edge: 0, direction: 1, lane: 0, s: 50 })).toMatchObject({ x: -150, z: expect.closeTo(w / 2, 4), yaw: expect.closeTo(-Math.PI / 2, 4) });
    expect(roads.sample({ edge: 0, direction: -1, lane: 1, s: 50 })).toMatchObject({ x: -50, z: expect.closeTo(-1.5 * w, 4), yaw: expect.closeTo(Math.PI / 2, 4) });
  });

  it('turns one-way streets round that the map draws against the traffic', () => {
    expect(roads.edge(2)).toMatchObject({ from: 0, to: 3, lanesForward: 1, lanesBackward: 0 });
    expect(roads.edge(2).points[0]).toEqual([0, 0, 0]);
    expect(roads.exits(3, 'car')).toEqual([]);
    expect(roads.exits(3, 'foot')).toEqual([{ edge: 2, direction: -1 }]);
  });

  it('tells a bridge from the road below', () => {
    expect(roads.nearest(-100, 2.5, { y: 0.5 })!.edge.id).toBe(0);
    expect(roads.nearest(-100, 0.5, { y: 8.5 })!.edge.id).toBe(4);
    expect(roads.nearest(-100, 2.9, { mode: 'foot' })!.edge.id).toBe(0);
    expect(roads.nearest(-100, 5)!.lane).toEqual({ edge: 4, direction: 1, lane: 1, s: 100 });
    expect(roads.nearest(-100, -4)!.lane).toEqual({ edge: 0, direction: -1, lane: 1, s: 100 });
    expect(roads.nearest(0, 900, { maxDistance: 50 })).toBeNull();
    expect([roads.nearest(NaN, 0), roads.route([0, 0], [NaN, NaN])]).toEqual([null, null]);
  });

  it('gives the two roads green one after the other', () => {
    const { signals } = roads, [j] = signals.junctions;
    expect(signals.posts.map((p) => `${p.edge}${p.direction}`).sort()).toEqual(['01', '1-1', '3-1']);
    expect(roads.signal(2, 1)).toBe('none');
    let now = 0;
    const r = new Roads(roads.data, () => now), seen = new Set<string>();
    for (now = 0; now < j.cycle; now += 0.5) {
      const main = r.signal(0, 1), side = r.signal(3, -1), walk = r.signals.crossing(-12, 0);
      expect(r.signal(1, -1)).toBe(main);
      expect(main !== 'red' && side !== 'red').toBe(false);
      if (walk !== 'wait') expect(main).toBe('red');
      seen.add(main).add(`side ${side}`).add(walk);
    }
    expect([...seen].sort()).toEqual(['blink', 'green', 'red', 'side green', 'side red', 'side yellow', 'wait', 'walk', 'yellow']);
    // The post stands at the right kerb and looks at the traffic.
    const post = signals.posts.find((p) => p.edge === 0)!;
    expect(post.position[2]).toBeGreaterThan(6.8);
    expect(post.yaw).toBeCloseTo(Math.PI / 2, 4);
  });

  it('cuts a road at a light between two junctions', () => {
    const r = new Roads(buildGraph(crossroads(), [-120, 0, 1.5, 0]), () => 0), cut = r.exits(1)[0];
    expect(r.edgeCount).toBe(6);
    expect(r.edge(0)).toMatchObject({ from: 1, to: 7, length: 80 });
    expect(r.edge(5)).toMatchObject({ from: 7, to: 0, length: 120, width: 13.600000381469727 });
    expect(r.signal(cut.edge, cut.direction)).not.toBe('none');
    expect(r.signals.junctions.length).toBe(2);
    expect(r.route([-190, 0], [-10, 0])!.length).toBeCloseTo(180, 3);
  });

  it('an empty network answers with nothing', () => {
    const none = new Roads(NO_ROADS(), () => 0);
    expect([none.nearest(0, 0), none.route([0, 0], [5, 5]), none.edgesNear(0, 0, 50), none.signals.crossing(0, 0)]).toEqual([null, null, [], 'none']);
  });
});

const FILE = 'public/worlds/istanbul/roads.owc';

describe.skipIf(!existsSync(FILE))('the real city', () => {
  let roads: Roads, now = 0;
  const rng = new SeededRng('roads-test');
  const span = (k: 0 | 1): number => (k ? rng.range(-8000, 8000) : rng.range(-9000, 9000));

  beforeAll(async () => {
    const b = readFileSync(FILE);
    roads = new Roads(buildGraph(await openRoads(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer), lights), () => now);
    const g = roads.data;
    roads.router.tables = { car: carTable(g, g.reach.car, g.reach.carPart), foot: footTable(g, g.reach.foot, g.reach.footPart) };
  }, 120_000);

  it('keeps every lane on the carriageway, on its own side', () => {
    const { data } = roads;
    let bad = 0, checked = 0;
    for (let n = 0; n < 60_000; n++) {
      const edge = rng.int(0, roads.edgeCount - 1), direction = rng.chance(0.5) ? 1 : -1, lanes = direction === 1 ? data.edges.lanesForward[edge] : data.edges.lanesBackward[edge];
      if (!lanes) continue;
      const lane = rng.int(0, lanes - 1), p = roads.sample({ edge, direction, lane, s: rng.range(0, data.length[edge]) }), half = data.edges.width[edge] / 2;
      const hit = roads.near(p.x, p.z, { maxDistance: 60, accept: (e) => e === edge })!;
      checked++;
      if (hit.distance > half + 0.01) bad++;
      expect(Number.isFinite(p.yaw + p.y)).toBe(true);
    }
    expect(checked).toBeGreaterThan(20_000);
    expect(bad).toBe(0);
  });

  it('finds the same nearest road as a look at every road', () => {
    const { edges, points: { xz } } = roads.data;
    for (let n = 0; n < 40; n++) {
      const x = span(0), z = span(1), mode = n % 2 ? 'car' : 'foot';
      let best = Infinity;
      for (let e = 0; e < edges.count; e++) {
        if (!roads.allows(e, mode) || edges.flags[e] & ROAD_FLAGS.tunnel) continue;
        for (let p = edges.start[e] + 1; p < edges.start[e + 1]; p++) {
          const ax = xz[p * 2 - 2], az = xz[p * 2 - 1], dx = xz[p * 2] - ax, dz = xz[p * 2 + 1] - az, l2 = dx * dx + dz * dz, t = l2 ? Math.min(Math.max(((x - ax) * dx + (z - az) * dz) / l2, 0), 1) : 0;
          best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz));
        }
      }
      const hit = roads.nearest(x, z, { mode });
      if (best > 400) expect(hit === null || hit.edge.tunnel).toBe(true);
      else if (!hit!.edge.tunnel) expect(hit!.distance).toBeCloseTo(best, 3);
    }
  });

  /** Plain Dijkstra over arcs: slow and obviously right. */
  function reference(a: { edge: number; s: number }, b: { edge: number; s: number }, foot: boolean): number {
    const g = roads.data, allowed = foot ? walkable : drivable, cost = new Float64Array(roads.edgeCount * 2).fill(Infinity), heap = new Heap();
    let best = Infinity;
    for (const arc of [a.edge * 2, a.edge * 2 + 1]) {
      if (!allowed(g, arc)) continue;
      const f = a.s / g.length[a.edge], c = arcCost(g, arc, foot) * (arc & 1 ? f : 1 - f);
      if (a.edge === b.edge && (arc & 1 ? b.s <= a.s : b.s >= a.s)) best = (Math.abs(a.s - b.s) / g.length[a.edge]) * arcCost(g, arc, foot);
      heap.push((cost[arc] = c), arc);
    }
    while (heap.size) {
      const c = heap.key, arc = heap.pop(), v = head(g, arc);
      if (c > cost[arc]) continue;
      if (c >= best) break;
      for (let k = g.touchStart[v]; k < g.touchStart[v + 1]; k++) {
        const next = g.touch[k];
        if (!allowed(g, next)) continue;
        const at = c + (foot ? 0 : turnCost(g, arc, next)), n = at + arcCost(g, next, foot);
        if (next >> 1 === b.edge) best = Math.min(best, at + arcCost(g, next, foot) * (next & 1 ? 1 - b.s / g.length[b.edge] : b.s / g.length[b.edge]));
        if (n < cost[next]) heap.push((cost[next] = n), next);
      }
    }
    return best;
  }

  it.each([['car', 24], ['foot', 10]] as const)('routes by %s cost hardly more than Dijkstra finds', (mode, count) => {
    let done = 0, extra = 0;
    for (let n = 0; done < count && n < count * 6; n++) {
      const from = [span(0), span(1)] as const, to = [span(0), span(1)] as const, route = roads.route([...from], [...to], { mode });
      if (!route) continue;
      done++;
      const cost = roads.router.cost, end = (p: readonly number[], e: number): { edge: number; s: number } => ({ edge: e, s: roads.near(p[0], p[2], { accept: (k) => k === e })!.s });
      const least = reference(end(route.points[0], route.edges[0].edge), end(route.points[route.points.length - 1], route.edges[route.edges.length - 1].edge), mode === 'foot');
      expect(cost).toBeGreaterThan(least - 0.01);
      expect(cost).toBeLessThan(least * (mode === 'car' ? 1.15 : SLACK) + 0.01);
      extra += cost / least - 1;
      const g = roads.data;
      let long = 0;
      for (let i = 1; i < route.points.length; i++) long += Math.hypot(...([0, 1, 2] as const).map((k) => route.points[i][k] - route.points[i - 1][k]));
      expect(Math.abs(long - route.length) / route.length).toBeLessThan(0.002);
      route.edges.forEach((r, i) => {
        const arc = r.edge * 2 + (r.direction === 1 ? 0 : 1), last = route.edges[i - 1];
        expect((mode === 'car' ? drivable : walkable)(g, arc)).toBe(true);
        if (last) expect(head(g, last.edge * 2 + (last.direction === 1 ? 0 : 1))).toBe(r.direction === 1 ? g.edges.from[r.edge] : g.edges.to[r.edge]);
      });
    }
    expect(done).toBe(count);
    expect(extra / done).toBeLessThan(0.03);
  }, 120_000);

  it('never gives green to roads that cross', () => {
    const { signals } = roads;
    expect(signals.junctions.length).toBeGreaterThan(400);
    let crossing = 0;
    for (const j of signals.junctions) {
      expect(j.cycle).toBeLessThan(200);
      const at = j.posts.map((p) => {
        const at = (back: number) => roads.sample({ edge: p.edge, direction: p.direction, lane: 0, s: roads.data.length[p.edge] - back }), a = at(18), b = at(0), l = Math.hypot(b.x - a.x, b.z - a.z);
        return { arc: 0, node: 0, lanes: 1, stop: 0, weight: 0, dx: (b.x - a.x) / l, dz: (b.z - a.z) / l, x: a.x, z: a.z };
      });
      for (now = 0; now < j.cycle; now += 1) {
        const open = j.posts.map((p) => signals.car(p) !== 'red');
        for (let a = 0; a < open.length; a++) for (let b = a + 1; b < open.length; b++) {
          if (!open[a] || !open[b]) continue;
          const A = at[a], B = at[b];
          // Paths straight ahead that meet within the next 40 m at a wide angle.
          const cross = A.dx * B.dz - A.dz * B.dx, ta = ((B.x - A.x) * B.dz - (B.z - A.z) * B.dx) / cross, tb = ((B.x - A.x) * A.dz - (B.z - A.z) * A.dx) / cross;
          if (Math.abs(cross) > 0.77 && ta > 0 && tb > 0 && ta < 40 && tb < 40 && !agree(A, B)) crossing++;
        }
        for (const [i, p] of j.posts.entries()) if (open[i]) expect(signals.walk(p)).toBe('wait');
      }
    }
    now = 0;
    expect(crossing).toBe(0);
  }, 60_000);
});
