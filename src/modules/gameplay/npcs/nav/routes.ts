import type { RoadClass, RoadEdge, RoadGraphService } from '@contracts';
import type { Rng } from '@contracts';
import '@contracts/ext/roads.ts';
import { CELL, isFoot } from './cells.ts';
import type { FootMap } from './foot-map.ts';

/** Where somebody is on the net of streets, and which way they go. */
export interface Course { edge: number; direction: 1 | -1; /** Metres from the start of the edge in walking direction. */ s: number; /** 1 = right pavement. */ side: 1 | -1 }

/** How gladly people turn into a street. */
const DRAW: Record<RoadClass, number> = {
  pedestrian: 6, living: 1.6, primary: 2, secondary: 2.2, tertiary: 1.8, residential: 1, service: 0.3, footway: 1.2, steps: 0.8, cycleway: 0.4, track: 0.3, trunk: 0.3, motorway: 0, busway: 0,
};
const ON_FOOT = new Set<RoadClass>(['pedestrian', 'living', 'footway', 'steps', 'cycleway', 'track']);

/** Decides which street comes next. Cheap: once per person and minute. */
export class Routes {
  readonly #roads: RoadGraphService | undefined;
  readonly #map: FootMap;

  constructor(map: FootMap, roads?: RoadGraphService) {
    this.#map = map;
    this.#roads = roads;
  }

  /** The street at this place, in a direction that fits `yaw` or any. */
  join(x: number, z: number, rng: Rng, yaw?: number): Course | null {
    const hit = this.#roads?.nearest(x, z, { mode: 'foot', maxDistance: 30 });
    if (!hit || hit.edge.tunnel) return null;
    const { edge, lane } = hit, along = lane.direction === 1 ? lane.s : edge.length - lane.s, p = place(edge, along);
    const direction = yaw === undefined ? (rng.chance(0.5) ? 1 : -1) : -Math.sin(yaw) * p.dx - Math.cos(yaw) * p.dz >= 0 ? 1 : -1;
    const right = ((x - p.x) * -p.dz + (z - p.z) * p.dx) * direction;
    return { edge: edge.id, direction, s: direction === 1 ? along : edge.length - along, side: right >= 0 ? 1 : -1 };
  }

  /** Moves `course` on by some metres and returns a place on the pavement there; null when the street offers none. */
  ahead(course: Course, metres: number, rng: Rng): { x: number; z: number } | null {
    const roads = this.#roads;
    if (!roads) return null;
    let edge = roads.edge(course.edge), left = metres;
    for (let hops = 0; hops < 12 && left > edge.length - course.s; hops++) {
      left -= edge.length - course.s;
      const next = this.#turn(edge, course.direction, rng);
      if (!next) break;
      course.edge = next.edge;
      course.direction = next.direction;
      course.s = 0;
      edge = roads.edge(next.edge);
    }
    course.s = Math.min(edge.length, course.s + left);
    const p = place(edge, course.direction === 1 ? course.s : edge.length - course.s), d = course.direction;
    // Right hand of the walker: (-dz, dx) of the travelled direction.
    const nx = -p.dz * d, nz = p.dx * d, wide = edge.width / 2;
    if (ON_FOOT.has(edge.class)) {
      // Everybody keeps a little to the right, that makes two streams.
      const o = wide * (0.1 + rng.next() * 0.65) * (rng.chance(0.8) ? 1 : -1);
      return this.#map.snap(p.x + nx * o, p.z + nz * o, 7);
    }
    for (const side of [course.side, -course.side] as const) {
      const at = this.#pavement(p.x, p.z, nx * side, nz * side, wide, rng);
      if (at) {
        course.side = side as 1 | -1;
        return at;
      }
    }
    return this.#map.snap(p.x, p.z, 10);
  }

  /** First metres beyond the kerb that belong to people. */
  #pavement(x: number, z: number, nx: number, nz: number, wide: number, rng: Rng): { x: number; z: number } | null {
    let first = 0, last = 0;
    for (let o = Math.max(0.8, wide - 1.6); o < wide + 7; o += 0.7) {
      const c = this.#map.cell(x + nx * o, z + nz * o);
      if (isFoot(c) && (c & 7) !== CELL.green && (c & 7) !== CELL.yard) {
        first ||= o;
        last = o;
      } else if (first) break;
    }
    if (!first) return null;
    const o = first + (last - first) * (0.25 + rng.next() * 0.5);
    return { x: x + nx * o, z: z + nz * o };
  }

  #turn(edge: RoadEdge, direction: 1 | -1, rng: Rng): { edge: number; direction: 1 | -1 } | null {
    const roads = this.#roads!, node = direction === 1 ? edge.to : edge.from, exits = roads.exits(node, 'foot'), end = place(edge, direction === 1 ? edge.length : 0);
    const dx = end.dx * direction, dz = end.dz * direction;
    let sum = 0, best: { edge: number; direction: 1 | -1 } | null = null;
    for (const e of exits) {
      if (e.edge === edge.id) continue;
      const next = roads.edge(e.edge);
      if (next.tunnel) continue;
      const p = place(next, e.direction === 1 ? 0 : next.length), cos = (p.dx * dx + p.dz * dz) * e.direction;
      const w = DRAW[next.class] * (cos > 0.8 ? 4 : cos > 0 ? 1.5 : cos > -0.7 ? 1 : 0.15);
      sum += w;
      if (w > 0 && rng.next() * sum < w) best = e;
    }
    // A dead end: back where they came from, like everybody who has reached home.
    return best ?? (exits.length ? { edge: edge.id, direction: direction === 1 ? -1 : 1 } : null);
  }
}

/** Point and direction at `s` metres from the start of an edge. */
export function place(edge: RoadEdge, s: number): { x: number; z: number; dx: number; dz: number } {
  const p = edge.points;
  let left = s;
  for (let i = 1; i < p.length; i++) {
    const [ax, , az] = p[i - 1]!, [bx, , bz] = p[i]!, l = Math.hypot(bx - ax, bz - az);
    if (left <= l || i === p.length - 1) {
      const t = l ? Math.min(1, left / l) : 0;
      return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, dx: l ? (bx - ax) / l : 1, dz: l ? (bz - az) / l : 0 };
    }
    left -= l;
  }
  return { x: p[0]![0], z: p[0]![2], dx: 1, dz: 0 };
}
