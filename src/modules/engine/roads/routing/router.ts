import type { Route, Vec2, Vec3 } from '@contracts';
import type { LandmarkTable } from '@contracts/ext/roads.ts';
import { ROAD_CLASSES } from '@kit/world/index.ts';
import { directionOf, drivable, head, tail, walkable } from '../graph/arcs.ts';
import type { Mode, Near, RoadGraph } from '../graph/road-graph.ts';
import { arcCost, turnCost } from './cost.ts';
import { Heap } from './heap.ts';
import { lowerBound } from './landmarks.ts';

/** Smaller islands of the network (a car park behind a gate) are no place to start from. */
const MAIN = 150;
const TERTIARY = ROAD_CLASSES.indexOf('tertiary');
/** Far from both ends (metres, along the axes) a driver stays on the larger roads: no side streets, and further out no tertiary roads. */
const SIDE_STREETS = 1500, SMALL_ROADS = 4000;
/** Landmarks that are asked during one search. */
const ACTIVE = 4;
/** The bound is stretched by this: a route may cost that much more than the best one, in return the search looks at a small part of the city. */
export const SLACK = 1.05;
/** Fastest pace anywhere, seconds per metre: bound by the straight line until the landmark tables have arrived. */
const FASTEST = { car: 3.6 / (120 * 0.95), foot: 1 / 1.35 };

/**
 * A* over arcs with landmark bounds. A car remembers the arc it arrived by, because turning costs time; on foot the
 * junction is enough. All buffers are allocated once.
 */
export class Router {
  tables: { car: LandmarkTable; foot: LandmarkTable } | null = null;
  /** Arcs taken from the queue by the last search. */
  settled = 0;
  /** Seconds of the last route. */
  cost = 0;
  readonly #graph: RoadGraph;
  readonly #heap = new Heap();
  readonly #g: Float64Array;
  readonly #f: Float64Array;
  readonly #stamp: Uint32Array;
  readonly #by: Int32Array;
  readonly #before: Int32Array;
  readonly #use: number[] = [];
  #run = 0;

  constructor(graph: RoadGraph) {
    const n = Math.max(graph.edgeCount * 2, graph.data.nodes.count);
    this.#graph = graph;
    this.#g = new Float64Array(n);
    this.#f = new Float64Array(n);
    this.#stamp = new Uint32Array(n);
    this.#by = new Int32Array(n);
    this.#before = new Int32Array(n);
  }

  route(from: Vec2, to: Vec2, opts: { mode?: Mode; avoid?: ReadonlySet<number> } = {}): Route | null {
    const { mode = 'car', avoid } = opts, { edges, reach } = this.#graph.data, size = reach[mode], part = mode === 'car' ? reach.carPart : reach.footPart;
    const main = (e: number): boolean => size[edges.from[e]] >= MAIN && part[edges.from[e]] === part[edges.to[e]] && !avoid?.has(e);
    const snap = (p: Vec2, accept: (e: number) => boolean): Near | null => this.#graph.near(p[0], p[1], { mode, maxDistance: 3000, accept });
    const a = snap(from, main) ?? snap(from, () => true);
    if (!a) return null;
    const home = part[edges.from[a.edge]], b = snap(to, (e) => part[edges.from[e]] === home && part[edges.to[e]] === home && !avoid?.has(e));
    if (!b) return null;
    return (mode === 'car' && this.search(a, b, mode, avoid, true)) || this.search(a, b, mode, avoid);
  }

  /** Between two places on the network. With `large` only main roads far from both ends. */
  search(a: Near, b: Near, mode: Mode, avoid?: ReadonlySet<number>, large = false): Route | null {
    const { data } = this.#graph, foot = mode === 'foot', allowed = foot ? walkable : drivable, heap = this.#heap, G = this.#g, F = this.#f, stamp = this.#stamp, run = ++this.#run, use = this.#use;
    const table = this.tables?.[mode], goals = [b.edge * 2, b.edge * 2 + 1].filter((arc) => allowed(data, arc)), size = data.length[b.edge] || 1;
    const share = goals.map((arc) => (arc & 1 ? 1 - b.s / size : b.s / size)), rest = goals.map((arc, i) => arcCost(data, arc, foot) * share[i]), { xz } = data.nodes;
    // Where the bound is measured to, and what to add to it: a car table ends at the far end of the goal, the others at its near end.
    const doors = goals.map((arc) => (table && !foot ? arc : tail(data, arc))), more = goals.map((arc, i) => (table && !foot ? rest[i] - arcCost(data, arc, false) : rest[i]));
    const bound = (arc: number): number => {
      const node = head(data, arc);
      let best = Infinity;
      for (let i = 0; i < goals.length; i++) {
        const d = doors[i], h = table ? lowerBound(table, foot ? node : arc, d, use) : Math.hypot(xz[node * 2] - xz[d * 2], xz[node * 2 + 1] - xz[d * 2 + 1]) * FASTEST[mode];
        if (h + more[i] < best) best = h + more[i];
      }
      return best;
    };
    if (table) this.#choose(table, foot ? head(data, a.edge * 2) : allowed(data, a.edge * 2) ? a.edge * 2 : a.edge * 2 + 1, doors[0]);
    let best = Infinity, last = -1, goal = -1;
    const key = (arc: number): number => (foot ? head(data, arc) : arc);
    const label = (arc: number, cost: number, before: number): void => {
      const k = key(arc);
      if (stamp[k] === run && G[k] <= cost) return;
      const f = cost + bound(arc) * SLACK;
      if (f >= best) return;
      stamp[k] = run, G[k] = cost, F[k] = f, this.#by[k] = arc, this.#before[k] = before;
      heap.push(f, k);
    };
    heap.clear();
    this.settled = 0;
    const long = data.length[a.edge] || 1;
    for (const arc of [a.edge * 2, a.edge * 2 + 1]) {
      if (!allowed(data, arc)) continue;
      const start = arcCost(data, arc, foot), left = arc & 1 ? a.s / long : 1 - a.s / long;
      if (a.edge === b.edge && (arc & 1 ? b.s <= a.s : b.s >= a.s)) {
        best = (Math.abs(b.s - a.s) / long) * start, goal = arc, last = -1;
      }
      label(arc, start * left, -1);
    }
    while (heap.size && heap.key < best) {
      const f = heap.key, k = heap.pop(), arc = this.#by[k], node = head(data, arc), cost = G[k];
      // An older, longer way to the same place.
      if (f > F[k]) continue;
      this.settled++;
      for (let i = data.touchStart[node]; i < data.touchStart[node + 1]; i++) {
        const next = data.touch[i];
        if (!allowed(data, next) || avoid?.has(next >> 1)) continue;
        if (large && data.edges.class[next >> 1] >= TERTIARY) {
          const x = xz[node * 2], z = xz[node * 2 + 1];
          if (Math.min(Math.abs(x - a.x) + Math.abs(z - a.z), Math.abs(x - b.x) + Math.abs(z - b.z)) > (data.edges.class[next >> 1] > TERTIARY ? SIDE_STREETS : SMALL_ROADS)) continue;
        }
        const there = cost + (foot ? 0 : turnCost(data, arc, next));
        if (next >> 1 === b.edge) {
          const total = there + rest[goals.indexOf(next)];
          if (total < best) best = total, last = k, goal = next;
        }
        label(next, there + arcCost(data, next, foot), k);
      }
    }
    this.cost = best;
    if (goal < 0) return null;
    const arcs = [goal];
    for (let k = last; k >= 0; k = this.#before[k]) arcs.push(this.#by[k]);
    return this.#describe(arcs.reverse(), a, b);
  }

  /** The landmarks that say most about this pair of places. */
  #choose(t: LandmarkTable, a: number, b: number): void {
    const score = Array.from({ length: t.count }, (_, k) => ({ k, d: lowerBound(t, a, b, [k]) })).sort((p, q) => q.d - p.d);
    this.#use.length = 0;
    for (const s of score.slice(0, ACTIVE)) this.#use.push(s.k);
  }

  #describe(arcs: readonly number[], a: Near, b: Near): Route {
    const { edges: { start }, points: { xz, y }, length, along } = this.#graph.data, points: Vec3[] = [[a.x, a.y, a.z]];
    let total = 0;
    const put = (x: number, h: number, z: number): void => {
      const p = points[points.length - 1];
      if (Math.abs(p[0] - x) + Math.abs(p[2] - z) > 0.02) points.push([x, h, z]);
    };
    arcs.forEach((arc, n) => {
      const e = arc >> 1, back = arc & 1, s0 = n === 0 ? a.s : back ? length[e] : 0, s1 = n === arcs.length - 1 ? b.s : back ? 0 : length[e];
      total += Math.abs(s1 - s0);
      for (let i = back ? start[e + 1] - 1 : start[e], end = back ? start[e] - 1 : start[e + 1], step = back ? -1 : 1; i !== end; i += step) {
        const s = along[i];
        if (back ? s <= s0 && s >= s1 : s >= s0 && s <= s1) put(xz[i * 2], y[i], xz[i * 2 + 1]);
      }
    });
    put(b.x, b.y, b.z);
    if (points.length === 1) points.push([b.x, b.y, b.z]);
    return { edges: arcs.map((arc) => ({ edge: arc >> 1, direction: directionOf(arc) })), length: total, points };
  }
}
