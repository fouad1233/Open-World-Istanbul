import type { RoadArrays } from '@contracts/ext/roads.ts';
import { NODE_FLAGS } from '@kit/world/index.ts';
import { drivable, head } from '../graph/arcs.ts';

/** Lights closer than this belong to one junction: the map puts them on every carriageway, often before the crossing. */
const LINK = 38;
/** A junction is not larger than this; along a boulevard the next crossing starts a new one. */
const WIDEST = 100;
/** Metres of road between two lights that are still the inside of a junction. */
const INSIDE = 45;

/** Nodes with a light that work together, and the junctions between them without one. */
export interface Cluster { lit: number[]; inside: Set<number> }

/** Nodes within `reach` metres by car from `start` (towards it with `back`), not driving on through a node with a light. */
function around(g: RoadArrays, start: number, lit: ReadonlySet<number>, back: boolean, reach: number): Map<number, number> {
  const out = new Map([[start, 0]]), open = [start];
  while (open.length) {
    const v = open.shift()!, d = out.get(v)!;
    if (v !== start && lit.has(v)) continue;
    for (let k = g.touchStart[v]; k < g.touchStart[v + 1]; k++) {
      const arc = g.touch[k], w = head(g, arc), n = d + g.length[arc >> 1];
      if (n > reach || !drivable(g, back ? arc ^ 1 : arc) || n >= (out.get(w) ?? Infinity)) continue;
      out.set(w, n);
      open.push(w);
    }
  }
  return out;
}

function inside(g: RoadArrays, lit: readonly number[]): Set<number> {
  const set = new Set(lit), out = new Set(lit), away = lit.map((n) => around(g, n, set, false, INSIDE)), towards = lit.map((n) => around(g, n, set, true, INSIDE));
  // There and back to the same light is an approach, from one light to another the inside.
  away.forEach((a, i) => towards.forEach((b, k) => {
    if (i !== k) for (const [n, d] of a) if (d + (b.get(n) ?? Infinity) <= INSIDE) out.add(n);
  }));
  return out;
}

export function findClusters(g: RoadArrays): Cluster[] {
  const { xz, flags, count } = g.nodes, level = (n: number): number => { const arc = g.touch[g.touchStart[n]], e = arc >> 1; return g.points.y[arc & 1 ? g.edges.start[e + 1] - 1 : g.edges.start[e]]; };
  const lit: number[] = [], cells = new Map<string, number[]>(), pairs: Array<[d: number, a: number, b: number]> = [];
  for (let n = 0; n < count; n++) if (flags[n] & NODE_FLAGS.signals) lit.push(n);
  for (const n of lit) {
    const i = Math.floor(xz[n * 2] / LINK), j = Math.floor(xz[n * 2 + 1] / LINK);
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of cells.get(`${i + a},${j + b}`) ?? []) {
      const d = Math.hypot(xz[n * 2] - xz[o * 2], xz[n * 2 + 1] - xz[o * 2 + 1]);
      if (d <= LINK && Math.abs(level(n) - level(o)) < 5) pairs.push([d, n, o]);
    }
    const key = `${i},${j}`;
    cells.set(key, [...(cells.get(key) ?? []), n]);
  }
  const of = new Map(lit.map((n) => [n, [n]]));
  for (const [, a, b] of pairs.sort((p, q) => p[0] - q[0] || p[1] - q[1])) {
    const A = of.get(a)!, B = of.get(b)!;
    if (A === B || A.some((n) => B.some((o) => Math.hypot(xz[n * 2] - xz[o * 2], xz[n * 2 + 1] - xz[o * 2 + 1]) > WIDEST))) continue;
    A.push(...B);
    for (const n of B) of.set(n, A);
  }
  return [...new Set(of.values())].map((c) => ({ lit: c, inside: inside(g, c) }));
}
