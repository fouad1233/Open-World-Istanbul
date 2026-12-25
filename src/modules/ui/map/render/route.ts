import { ROAD_FLAGS, type RoadData } from '../../../../kit/world/decode-roads.ts';
import { RoadIndex } from './road-index.ts';

export interface RouteAnswer {
  /** x, y, z triples. */
  points: Float32Array;
  length: number;
  /** Seconds at the speed limits, junctions included. */
  seconds: number;
}

const TOP_SPEED = 34, WALK = 1.5;
/** Seconds lost per junction. */
const JUNCTION = 2.5;

/** Shortest time over the road graph (A*), one-way streets respected for cars. */
export class Router {
  readonly #index: RoadIndex;
  readonly #r: RoadData;
  readonly #length: Float32Array;
  /** Edges that leave node n: `out[outStart[n]]` to `out[outStart[n + 1]]`, edge * 2 + 1 when it is travelled backwards. */
  readonly #outStart: Uint32Array;
  readonly #out: Uint32Array;
  /** Nodes one can drive to and come back from: the large connected part. Private yards would end every route. */
  readonly #main: Uint8Array;
  readonly #cost: Float32Array;
  readonly #via: Int32Array;

  constructor(index: RoadIndex) {
    this.#index = index;
    const r = (this.#r = index.roads), { edges, nodes, points } = r;
    this.#length = new Float32Array(edges.count);
    for (let e = 0; e < edges.count; e++) for (let i = edges.start[e] + 1; i < edges.start[e + 1]; i++) this.#length[e] += Math.hypot(points.xz[i * 2] - points.xz[i * 2 - 2], points.xz[i * 2 + 1] - points.xz[i * 2 - 1]);
    const start = (this.#outStart = new Uint32Array(nodes.count + 1));
    for (let e = 0; e < edges.count; e++) {
      start[edges.from[e] + 1]++;
      start[edges.to[e] + 1]++;
    }
    for (let n = 0; n < nodes.count; n++) start[n + 1] += start[n];
    const fill = start.slice();
    this.#out = new Uint32Array(edges.count * 2);
    for (let e = 0; e < edges.count; e++) {
      this.#out[fill[edges.from[e]]++] = e * 2;
      this.#out[fill[edges.to[e]]++] = e * 2 + 1;
    }
    this.#cost = new Float32Array(nodes.count);
    this.#via = new Int32Array(nodes.count);
    this.#main = this.#largest();
  }

  #open(edge: number, back: boolean, car: boolean): boolean {
    const { flags, lanesForward, lanesBackward } = this.#r.edges;
    if (!car) return (flags[edge] & ROAD_FLAGS.pedestrians) !== 0;
    return (flags[edge] & ROAD_FLAGS.cars) !== 0 && (back ? lanesBackward[edge] > 0 : lanesForward[edge] > 0);
  }

  /** Reachable from, and leading to, one node in the biggest car network. */
  #largest(): Uint8Array {
    const { nodes, edges } = this.#r, seen = new Uint8Array(nodes.count);
    const flood = (from: number, mark: number, reverse: boolean): number => {
      const stack = [from];
      let size = 0;
      seen[from] |= mark;
      while (stack.length) {
        const n = stack.pop()!;
        size++;
        for (let i = this.#outStart[n]; i < this.#outStart[n + 1]; i++) {
          const e = this.#out[i] >> 1, back = (this.#out[i] & 1) === 1, to = back ? edges.from[e] : edges.to[e];
          if (!(seen[to] & mark) && this.#open(e, reverse ? !back : back, true)) {
            seen[to] |= mark;
            stack.push(to);
          }
        }
      }
      return size;
    };
    let best = 0, size = 0;
    for (let n = 0; n < nodes.count; n++) if (!(seen[n] & 1)) {
      const s = flood(n, 1, false);
      if (s > size) [best, size] = [n, s];
      if (size > nodes.count / 3) break;
    }
    seen.fill(0);
    if (nodes.count) {
      flood(best, 1, false);
      flood(best, 2, true);
    }
    return seen;
  }

  /** Where a car can stop next to a place, on the right-hand side of the street. */
  kerb(at: { x: number; z: number }): { x: number; z: number; yaw: number } | null {
    const { edges, points } = this.#r;
    const hit = this.#index.nearest(at.x, at.z, (e) => this.#open(e, false, true) && this.#main[edges.from[e]] === 3 && edges.speed[e] <= 50 && !(edges.flags[e] & (ROAD_FLAGS.tunnel | ROAD_FLAGS.bridge)));
    if (!hit) return null;
    const i = hit.at * 2, dx = points.xz[i + 2] - points.xz[i], dz = points.xz[i + 3] - points.xz[i + 1], l = Math.hypot(dx, dz) || 1, side = Math.max(0, edges.width[hit.edge] / 2 - 1.2);
    return { x: hit.x - (dz / l) * side, z: hit.z + (dx / l) * side, yaw: Math.atan2(-dx, -dz) };
  }

  route(from: { x: number; z: number }, to: { x: number; z: number }, car: boolean): RouteAnswer | null {
    const { edges, nodes, points } = this.#r, main = this.#main;
    const usable = (e: number): boolean => (this.#open(e, false, car) || this.#open(e, true, car)) && (!car || (main[edges.from[e]] === 3 && main[edges.to[e]] === 3));
    const a = this.#index.nearest(from.x, from.z, usable), b = this.#index.nearest(to.x, to.z, usable);
    if (!a || !b) return null;
    const speed = (e: number): number => (car ? Math.max(3, edges.speed[e] / 3.6) * 0.8 : WALK), top = car ? TOP_SPEED : WALK;
    /** Metres from the first point of the edge to a hit. */
    const along = (h: { edge: number; at: number; t: number }): number => {
      let d = 0;
      for (let i = edges.start[h.edge]; i <= h.at; i++) d += Math.hypot(points.xz[i * 2 + 2] - points.xz[i * 2], points.xz[i * 2 + 3] - points.xz[i * 2 + 1]) * (i === h.at ? h.t : 1);
      return d;
    };
    const sa = along(a), sb = along(b);
    if (a.edge === b.edge && this.#open(a.edge, sb < sa, car)) return this.#answer([], a, b, sa, sb, null);
    const cost = this.#cost.fill(Infinity), via = this.#via.fill(-1), heap = new Heap();
    const guess = (n: number): number => Math.hypot(nodes.xz[n * 2] - b.x, nodes.xz[n * 2 + 1] - b.z) / top;
    const reach = (n: number, seconds: number, by: number): void => {
      if (seconds >= cost[n]) return;
      cost[n] = seconds;
      via[n] = by;
      heap.push(n, seconds + guess(n));
    };
    const START = -2;
    if (this.#open(a.edge, false, car)) reach(edges.to[a.edge], (this.#length[a.edge] - sa) / speed(a.edge), START);
    if (this.#open(a.edge, true, car)) reach(edges.from[a.edge], sa / speed(a.edge), START);
    const forward = this.#open(b.edge, false, car), backward = this.#open(b.edge, true, car), lb = this.#length[b.edge];
    let best = Infinity, last = -1;
    while (heap.size) {
      const [n, estimate] = heap.pop();
      if (estimate >= best) break;
      if (estimate > cost[n] + guess(n) + 1e-3) continue;
      if (forward && n === edges.from[b.edge] && cost[n] + sb / speed(b.edge) < best) [best, last] = [cost[n] + sb / speed(b.edge), n];
      if (backward && n === edges.to[b.edge] && cost[n] + (lb - sb) / speed(b.edge) < best) [best, last] = [cost[n] + (lb - sb) / speed(b.edge), n];
      for (let i = this.#outStart[n]; i < this.#outStart[n + 1]; i++) {
        const e = this.#out[i] >> 1, back = (this.#out[i] & 1) === 1;
        if (this.#open(e, back, car)) reach(back ? edges.from[e] : edges.to[e], cost[n] + this.#length[e] / speed(e) + (car ? JUNCTION : 0), this.#out[i]);
      }
    }
    if (last < 0) return null;
    const steps: number[] = [];
    for (let n = last; via[n] >= 0; ) {
      const step = via[n], e = step >> 1;
      steps.push(step);
      n = step & 1 ? edges.to[e] : edges.from[e];
    }
    return this.#answer(steps.reverse(), a, b, sa, sb, { seconds: best, last });
  }

  #answer(steps: readonly number[], a: { edge: number; at: number; x: number; z: number }, b: { edge: number; at: number; x: number; z: number }, sa: number, sb: number, found: { seconds: number; last: number } | null): RouteAnswer {
    const { edges, points } = this.#r, out: number[] = [];
    const point = (i: number): void => void out.push(points.xz[i * 2], points.y[i], points.xz[i * 2 + 1]);
    const walk = (i: number, end: number): void => {
      for (const d = Math.sign(end - i); i !== end; i += d) point(i);
      point(end);
    };
    out.push(a.x, points.y[a.at], a.z);
    if (!found) {
      if (sb > sa && b.at > a.at) walk(a.at + 1, b.at);
      else if (sb < sa && a.at > b.at) walk(a.at, b.at + 1);
    } else {
      const next = steps.length ? (steps[0] & 1 ? edges.to[steps[0] >> 1] : edges.from[steps[0] >> 1]) : found.last;
      if (next === edges.to[a.edge]) walk(a.at + 1, edges.start[a.edge + 1] - 1);
      else walk(a.at, edges.start[a.edge]);
      for (const step of steps) {
        const e = step >> 1, i0 = edges.start[e], i1 = edges.start[e + 1] - 1;
        if (step & 1) walk(i1, i0);
        else walk(i0, i1);
      }
      if (found.last === edges.from[b.edge]) walk(edges.start[b.edge], b.at);
      else walk(edges.start[b.edge + 1] - 1, b.at + 1);
    }
    out.push(b.x, points.y[b.at], b.z);
    let length = 0;
    for (let i = 3; i < out.length; i += 3) length += Math.hypot(out[i] - out[i - 3], out[i + 2] - out[i - 1]);
    return { points: Float32Array.from(out), length, seconds: found?.seconds ?? length / 8 };
  }
}

/** Binary heap of (node, priority). */
class Heap {
  readonly #node: number[] = [];
  readonly #key: number[] = [];
  get size(): number {
    return this.#node.length;
  }

  push(node: number, key: number): void {
    const n = this.#node, k = this.#key;
    let i = n.length;
    for (let p = (i - 1) >> 1; i > 0 && k[p] > key; i = p, p = (i - 1) >> 1) {
      n[i] = n[p];
      k[i] = k[p];
    }
    n[i] = node;
    k[i] = key;
  }

  pop(): [number, number] {
    const n = this.#node, k = this.#key, top: [number, number] = [n[0], k[0]], node = n.pop()!, key = k.pop()!, size = n.length;
    if (!size) return top;
    let i = 0;
    for (let c = 1; c < size; c = i * 2 + 1) {
      if (c + 1 < size && k[c + 1] < k[c]) c++;
      if (k[c] >= key) break;
      n[i] = n[c];
      k[i] = k[c];
      i = c;
    }
    n[i] = node;
    k[i] = key;
    return top;
  }
}
