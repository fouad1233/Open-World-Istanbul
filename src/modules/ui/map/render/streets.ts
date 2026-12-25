import type { FarData } from '@contracts';
import { ROAD_CLASSES } from '../../../../kit/world/tables.ts';
import { levelScale, type Rect } from '../projection.ts';
import { fold, type Findable } from '../search.ts';
import type { StreetLabel } from './protocol.ts';
import type { RoadIndex } from './road-index.ts';

const RANK = new Uint8Array(ROAD_CLASSES.map((c) => ({ motorway: 6, trunk: 6, primary: 5, secondary: 4, tertiary: 3, pedestrian: 3, residential: 2, living: 2, busway: 0, service: 1, footway: 1, steps: 1, cycleway: 0, track: 1 })[c]));
/** Lowest rank with a name on the map, by level. */
const RANK_FROM = [9, 9, 9, 6, 5, 3, 2, 1, 1];

const SHIFTS = [0, 0.16, -0.16, 0.3, -0.3];

export const shortStreet = (name: string): string =>
  name.replace(/\b(Sokağı|Sokak)$/u, 'Sk.').replace(/\b(Caddesi|Cadde)$/u, 'Cad.').replace(/\b(Bulvarı|Bulvar)$/u, 'Blv.');

/** Names that belong into one tile. Pieces of a street between junctions are joined first, so long names find room. */
export function streetLabels(index: RoadIndex, box: Rect, level: number): StreetLabel[] {
  const { edges, points, names } = index.roads, scale = levelScale(level), from = RANK_FROM[level], byName = new Map<number, number[]>();
  for (const e of index.in(box, (k) => edges.name[k] > 0 && RANK[edges.class[k]] >= from)) {
    const list = byName.get(edges.name[e]);
    if (list) list.push(e);
    else byName.set(edges.name[e], [e]);
  }
  const out: StreetLabel[] = [];
  for (const [n, list] of byName) {
    const text = shortStreet(names[n]), need = text.length * 6.6 * scale, left = new Set(list);
    while (left.size) {
      const chain = grow(index, left), xy: number[] = [];
      let rank = 0, length = 0;
      for (const { edge, back } of chain) {
        rank = Math.max(rank, RANK[edges.class[edge]]);
        for (let i = 0, a = edges.start[edge], b = edges.start[edge + 1] - 1; a + i <= b; i++) {
          const p = (back ? b - i : a + i) * 2;
          if (xy.length) length += Math.hypot(points.xz[p] - xy[xy.length - 2], points.xz[p + 1] - xy[xy.length - 1]);
          xy.push(points.xz[p], points.xz[p + 1]);
        }
      }
      // One name per 420 pixels of street.
      const times = Math.max(1, Math.floor(length / (420 * scale)));
      if (length >= need) for (let i = 0; i < times; i++) for (const shift of SHIFTS) {
        const mid = (length * (i + 0.5 + shift)) / times, a = along(xy, mid - need / 2), b = along(xy, mid + need / 2), m = along(xy, mid);
        const x = (a.x + b.x + m.x * 2) / 4, z = (a.z + b.z + m.z * 2) / 4;
        // In a bend: try further along.
        if (Math.hypot(b.x - a.x, b.z - a.z) < need * 0.94) continue;
        if (x >= box.x0 && x < box.x1 && z >= box.z0 && z < box.z1) out.push({ text, x, z, angle: Math.atan((b.z - a.z) / (b.x - a.x || 1e-6)), rank });
        break;
      }
    }
  }
  return out;
}

function grow(index: RoadIndex, left: Set<number>): Array<{ edge: number; back: boolean }> {
  const { from, to } = index.roads.edges, first: number = left.values().next().value!, chain = [{ edge: first, back: false }];
  left.delete(first);
  for (const atEnd of [true, false]) {
    let node = atEnd ? to[first] : from[first];
    for (let more = true; more; ) {
      more = false;
      for (const e of left) if (from[e] === node || to[e] === node) {
        const forward = (from[e] === node) === atEnd;
        chain[atEnd ? 'push' : 'unshift']({ edge: e, back: !forward });
        node = from[e] === node ? to[e] : from[e];
        left.delete(e);
        more = true;
        break;
      }
    }
  }
  return chain;
}

function along(xy: readonly number[], at: number): { x: number; z: number } {
  let i = 2;
  for (; i < xy.length; i += 2) {
    const d = Math.hypot(xy[i] - xy[i - 2], xy[i + 1] - xy[i - 1]);
    if (at <= d) return { x: xy[i - 2] + ((xy[i] - xy[i - 2]) * at) / (d || 1), z: xy[i - 1] + ((xy[i + 1] - xy[i - 1]) * at) / (d || 1) };
    at -= d;
  }
  return { x: xy[i - 2], z: xy[i - 1] };
}

export interface Street extends Findable { name: string; neighbourhood: number }

/** Every named street once per part of the city: a name that occurs in ten districts gives ten entries. */
export function listStreets(index: RoadIndex, far: FarData): Street[] {
  const { edges, points, names } = index.roads, places = new Map<number, Array<{ x: number; z: number; longest: number; rank: number }>>();
  for (let e = 0; e < edges.count; e++) {
    const n = edges.name[e];
    if (!n) continue;
    const mid = (edges.start[e] + edges.start[e + 1]) >> 1, x = points.xz[mid * 2], z = points.xz[mid * 2 + 1];
    const longest = Math.hypot(points.xz[edges.start[e + 1] * 2 - 2] - points.xz[edges.start[e] * 2], points.xz[edges.start[e + 1] * 2 - 1] - points.xz[edges.start[e] * 2 + 1]);
    const list = places.get(n) ?? [], same = list.find((p) => Math.hypot(p.x - x, p.z - z) < (RANK[edges.class[e]] > 3 ? 4000 : 900));
    if (!same) list.push({ x, z, longest, rank: RANK[edges.class[e]] });
    else if (longest > same.longest) Object.assign(same, { x, z, longest });
    places.set(n, list);
  }
  const g = far.neighbourhood;
  const neighbourhood = (x: number, z: number): number => g.data[Math.min(g.height - 1, Math.max(0, Math.floor((z - g.z) / g.cell))) * g.width + Math.min(g.width - 1, Math.max(0, Math.floor((x - g.x) / g.cell)))];
  return [...places].flatMap(([n, list]) => list.map((p) => ({ name: names[n], key: fold(names[n]), x: p.x, z: p.z, weight: p.rank, neighbourhood: neighbourhood(p.x, p.z) })));
}
