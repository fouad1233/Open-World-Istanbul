import type { LandmarkTable } from '@contracts/ext/roads.ts';
import { drivable, head, tail, walkable } from '../graph/arcs.ts';
import { arcCost, turnCost, type CostData } from './cost.ts';
import { Heap } from './heap.ts';

/** Seconds on foot from a node to every node. The way back takes as long. */
export function walkTimes(g: CostData, start: number, heap = new Heap()): Float32Array {
  const out = new Float32Array(g.nodes.count).fill(Infinity);
  out[start] = 0;
  heap.clear();
  heap.push(0, start);
  while (heap.size) {
    const d = heap.key, v = heap.pop();
    if (d > out[v]) continue;
    for (let k = g.touchStart[v]; k < g.touchStart[v + 1]; k++) {
      const arc = g.touch[k];
      if (!walkable(g, arc)) continue;
      const w = head(g, arc), n = Math.fround(d + arcCost(g, arc, true));
      if (n < out[w]) heap.push((out[w] = n), w);
    }
  }
  return out;
}

/** Seconds by car, turns included, from the end of one arc to the end of every arc; with `back` from the end of every arc to the end of this one. */
export function driveTimes(g: CostData, start: number, back: boolean, heap = new Heap()): Float32Array {
  const out = new Float32Array(g.edges.count * 2).fill(Infinity);
  out[start] = 0;
  heap.clear();
  heap.push(0, start);
  while (heap.size) {
    const d = heap.key, a = heap.pop();
    if (d > out[a]) continue;
    const v = back ? tail(g, a) : head(g, a), own = back ? arcCost(g, a, false) : 0;
    for (let k = g.touchStart[v]; k < g.touchStart[v + 1]; k++) {
      const b = back ? g.touch[k] ^ 1 : g.touch[k];
      if (!drivable(g, b)) continue;
      const n = Math.fround(d + (back ? own + turnCost(g, b, a) : turnCost(g, a, b) + arcCost(g, b, false)));
      if (n < out[b]) heap.push((out[b] = n), b);
    }
  }
  return out;
}

/** The node farthest out in each of `count` directions, for every large part of the network: on foot nobody crosses the Bosphorus. */
function corners(g: CostData, size: Uint32Array, part: Uint32Array, count: number): number[] {
  const parts = new Map<number, { n: number; x: number; z: number }>(), { xz } = g.nodes;
  let most = 0;
  for (const s of size) most = Math.max(most, s);
  for (let i = 0; i < size.length; i++) {
    if (size[i] < most / 5) continue;
    let p = parts.get(part[i]);
    if (!p) parts.set(part[i], (p = { n: 0, x: 0, z: 0 }));
    p.n++, p.x += xz[i * 2], p.z += xz[i * 2 + 1];
  }
  const out: number[] = [];
  for (const [id, { n, x, z }] of parts) {
    const best = new Array<number>(count).fill(-1), far = new Float64Array(count);
    for (let i = 0; i < size.length; i++) {
      if (part[i] !== id) continue;
      const dx = xz[i * 2] - x / n, dz = xz[i * 2 + 1] - z / n, d = Math.hypot(dx, dz), k = Math.floor(((Math.atan2(dz, dx) / Math.PI + 1) / 2) * count) % count;
      if (d > far[k]) far[k] = d, best[k] = i;
    }
    out.push(...best.filter((b) => b >= 0));
  }
  return out;
}

function pack(lists: readonly Float32Array[], unit: number): Uint16Array {
  const K = lists.length, out = new Uint16Array(lists[0].length * K).fill(65535);
  lists.forEach((list, k) => {
    for (let i = 0; i < list.length; i++) if (list[i] < Infinity) out[i * K + k] = Math.floor(list[i] / unit);
  });
  return out;
}

const finest = (lists: readonly Float32Array[]): number => {
  let top = 1;
  for (const list of lists) for (const d of list) if (d < Infinity && d > top) top = d;
  return Math.max(top / 65000, 0.05);
};

export function footTable(g: CostData, size: Uint32Array, part: Uint32Array, count = 6): LandmarkTable {
  const heap = new Heap(), lists = corners(g, size, part, count).map((n) => walkTimes(g, n, heap)), unit = finest(lists), table = pack(lists, unit);
  return { count: lists.length, unit, from: table, to: table };
}

export function carTable(g: CostData, size: Uint32Array, part: Uint32Array, count = 8): LandmarkTable {
  const heap = new Heap(), arcs: number[] = [];
  for (const n of corners(g, size, part, count)) {
    for (let k = g.touchStart[n]; k < g.touchStart[n + 1]; k++) if (drivable(g, g.touch[k])) { arcs.push(g.touch[k]); break; }
  }
  const from = arcs.map((a) => driveTimes(g, a, false, heap)), to = arcs.map((a) => driveTimes(g, a, true, heap)), unit = finest([...from, ...to]);
  return { count: arcs.length, unit, from: pack(from, unit), to: pack(to, unit) };
}

/** Seconds that at least lie between two places of the table. */
export function lowerBound(t: LandmarkTable, a: number, b: number, use: ArrayLike<number>): number {
  const A = a * t.count, B = b * t.count;
  let best = 0;
  for (let i = 0; i < use.length; i++) {
    const k = use[i], af = t.from[A + k], bf = t.from[B + k], at = t.to[A + k], bt = t.to[B + k];
    if (af !== 65535 && bf !== 65535 && bf - af > best) best = bf - af;
    if (at !== 65535 && bt !== 65535 && at - bt > best) best = at - bt;
  }
  // Both values were rounded down.
  return Math.max(best - 1, 0) * t.unit;
}
