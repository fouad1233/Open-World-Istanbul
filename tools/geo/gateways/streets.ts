import type { TileData } from '../../../src/contracts/index.ts';
import { BUILDING_KINDS, ROAD_FLAGS, sampleHeight, type RoadData } from '../../../src/kit/world/index.ts';
import { spansIn, within, type Outline } from '../../../src/kit/world/passage.ts';

const CELL = 64, cellOf = (x: number, z: number): number => (Math.floor(x / CELL) + 5000) * 20000 + Math.floor(z / CELL) + 5000;
/** A street this far above or below the ground runs over the house or in a tunnel under it. */
export const LEVEL = 1.2;

/** A street through a house, in tile-local metres. */
export interface Course { /** x, z pairs, until even the kerb is clear of the house where it goes on. */ line: number[]; width: number; /** Metres of the line where its middle first enters and last leaves the house. */ from: number; to: number }
/** Metres of a street beside its middle that no wall may stand on: half the carriageway and this. */
const KERB = 0.5;
/** A street is followed this far along a house it only touches. */
const ALONG = 160;

export const lengthOf = (line: readonly number[]): number => {
  let l = 0;
  for (let i = 2; i < line.length; i += 2) l += Math.hypot(line[i]! - line[i - 2]!, line[i + 1]! - line[i - 1]!);
  return l;
};
/** Point and direction `s` metres along the line. */
export function pointAt(line: readonly number[], s: number): { x: number; z: number; tx: number; tz: number } {
  for (let i = 2; ; i += 2) {
    const ax = line[i - 2]!, az = line[i - 1]!, dx = line[i]! - ax, dz = line[i + 1]! - az, l = Math.hypot(dx, dz) || 1e-6;
    if (s <= l || i + 2 >= line.length) return { x: ax + (dx * s) / l, z: az + (dz * s) / l, tx: dx / l, tz: dz / l };
    s -= l;
  }
}
/** The line between two places on it. */
export function pieceOf(line: readonly number[], from: number, to: number): number[] {
  const a = pointAt(line, from), b = pointAt(line, to), out = [a.x, a.z];
  for (let i = 2, s = 0; i + 2 < line.length; i += 2) {
    s += Math.hypot(line[i]! - line[i - 2]!, line[i + 1]! - line[i - 1]!);
    if (s > from + 0.1 && s < to - 0.1) out.push(line[i]!, line[i + 1]!);
  }
  return [...out, b.x, b.z];
}

/** All streets for cars, by place. */
export class Streets {
  readonly roads: RoadData;
  readonly #cells = new Map<number, Set<number>>();
  readonly #at = new Map<number, number[]>();

  constructor(roads: RoadData) {
    this.roads = roads;
    const { edges: E, points: P } = roads;
    for (let e = 0; e < E.count; e++) {
      if (!(E.flags[e]! & ROAD_FLAGS.cars)) continue;
      for (const node of [E.from[e]!, E.to[e]!]) (this.#at.get(node) ?? this.#at.set(node, []).get(node)!).push(e);
      for (let p = E.start[e]!; p + 1 < E.start[e + 1]!; p++) {
        const ax = P.xz[p * 2]!, az = P.xz[p * 2 + 1]!, dx = P.xz[p * 2 + 2]! - ax, dz = P.xz[p * 2 + 3]! - az, n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 20));
        for (let i = 0; i <= n; i++) {
          const c = cellOf(ax + (dx * i) / n, az + (dz * i) / n);
          (this.#cells.get(c) ?? this.#cells.set(c, new Set()).get(c)!).add(e);
        }
      }
    }
  }

  tunnel(edges: readonly number[]): boolean {
    return edges.every((e) => (this.roads.edges.flags[e]! & ROAD_FLAGS.tunnel) !== 0);
  }

  near(x0: number, z0: number, x1: number, z1: number): Set<number> {
    const out = new Set<number>();
    for (let x = Math.floor(x0 / CELL); x <= Math.floor(x1 / CELL); x++) for (let z = Math.floor(z0 / CELL); z <= Math.floor(z1 / CELL); z++) for (const e of this.#cells.get((x + 5000) * 20000 + z + 5000) ?? []) out.add(e);
    return out;
  }

  /** Points of an edge from the corner (ox, oz) of a tile, turned round when `back`. */
  line(e: number, ox: number, oz: number, back = false): number[] {
    const { start } = this.roads.edges, { xz } = this.roads.points, out: number[] = [];
    for (let p = start[e]!; p < start[e + 1]!; p++) out.push(xz[p * 2]! - ox, xz[p * 2 + 1]! - oz);
    if (!back) return out;
    const turned: number[] = [];
    for (let i = out.length - 2; i >= 0; i -= 2) turned.push(out[i]!, out[i + 1]!);
    return turned;
  }

  /** Metres of an edge inside the rings, and how high it runs above the ground there. */
  inside(e: number, tile: TileData, rings: readonly Outline[]): { metres: number; above: number } {
    const line = this.line(e, tile.x, tile.z), { start } = this.roads.edges, { y } = this.roads.points;
    let metres = 0, above = 0, n = 0;
    for (let i = 0; i + 2 < line.length; i += 2) for (const [a, b] of spansIn(rings, line[i]!, line[i + 1]!, line[i + 2]!, line[i + 3]!)) {
      metres += b - a;
      const l = Math.hypot(line[i + 2]! - line[i]!, line[i + 3]! - line[i + 1]!), p = start[e]! + i / 2;
      for (let s = a + Math.min(0.25, (b - a) / 2); s < b; s += 0.5, n++) above += y[p]! + ((y[p + 1]! - y[p]!) * s) / l - sampleHeight(tile.heights, line[i]! + ((line[i + 2]! - line[i]!) * s) / l, line[i + 1]! + ((line[i + 3]! - line[i + 1]!) * s) / l);
    }
    return { metres, above: n ? above / n : 0 };
  }

  /** Edges on the level of the ground that run at least `least` metres inside the rings. */
  through(tile: TileData, rings: readonly Outline[], least: number): number[] {
    const { x, z } = rings[0]!, near = this.near(Math.min(...x) + tile.x, Math.min(...z) + tile.z, Math.max(...x) + tile.x, Math.max(...z) + tile.z);
    return [...near].filter((e) => {
      const { metres, above } = this.inside(e, tile, rings);
      return metres >= least && Math.abs(above) < LEVEL;
    });
  }

  /** The streets through a house as whole lines, each followed a little beyond the walls. */
  courses(tile: TileData, rings: readonly Outline[], edges: readonly number[]): Course[] {
    const { edges: E } = this.roads, left = new Set([...edges].sort((a, b) => this.inside(b, tile, rings).metres - this.inside(a, tile, rings).metres)), out: Course[] = [];
    for (const first of left) {
      left.delete(first);
      const own = [first], seen = new Set([E.from[first]!, E.to[first]!]);
      let line = this.line(first, tile.x, tile.z), width = E.width[first]!;
      for (const forward of [true, false]) {
        let node = forward ? E.to[first]! : E.from[first]!;
        for (let k = 0; k < 40; k++) {
          const n = line.length, end = forward ? n - 2 : 0, next = forward ? n - 4 : 2, dx = line[end]! - line[next]!, dz = line[end + 1]! - line[next + 1]!, l = Math.hypot(dx, dz) || 1;
          const clear = this.#clear(line, width / 2 + KERB, rings, forward);
          if (clear.sides > 2 || clear.middle > ALONG) break;
          let best = -1, most = 0.45;
          for (const e of this.#at.get(node) ?? []) {
            // A way round comes back to where it began: its last piece is a street of its own.
            if (own.includes(e) || seen.has(E.from[e] === node ? E.to[e]! : E.from[e]!) || (within(rings, line[end]!, line[end + 1]!) && !left.has(e))) continue;
            const q = this.line(e, tile.x, tile.z, E.from[e] !== node), qx = q[2]! - q[0]!, qz = q[3]! - q[1]!, cos = (qx * dx + qz * dz) / (Math.hypot(qx, qz) * l || 1);
            if (cos > most) [best, most] = [e, cos];
          }
          if (best < 0) break;
          const more = this.line(best, tile.x, tile.z, E.from[best] !== node);
          line = forward ? [...line, ...more.slice(2)] : [...this.line(best, tile.x, tile.z, E.from[best] === node).slice(0, -2), ...line];
          if (left.delete(best)) width = Math.max(width, E.width[best]!);
          own.push(best);
          node = E.from[best] === node ? E.to[best]! : E.from[best]!;
          seen.add(node);
        }
      }
      const [from, to] = this.#reach(line, rings), l = lengthOf(line), side = width / 2 + KERB, a = Math.max(0, from - this.#clear(line, side, rings, false).along - 3), b = Math.min(l, to + this.#clear(line, side, rings, true).along + 3);
      out.push({ line: pieceOf(line, a, b), width, from: from - a, to: to - a });
    }
    return out;
  }

  #reach(line: readonly number[], rings: readonly Outline[]): [number, number] {
    let from = Infinity, to = 0, s = 0;
    for (let i = 0; i + 2 < line.length; i += 2) {
      for (const [a, b] of spansIn(rings, line[i]!, line[i + 1]!, line[i + 2]!, line[i + 3]!)) [from, to] = [Math.min(from, s + a), Math.max(to, s + b)];
      s += Math.hypot(line[i + 2]! - line[i]!, line[i + 3]! - line[i + 1]!);
    }
    return [Math.min(from, to), to];
  }

  /** How far a line goes on behind the house: metres since its middle left it, since its kerbs left it, and between the two. Stops looking where both have been clear for a while. */
  #clear(line: readonly number[], side: number, rings: readonly Outline[], forward: boolean): { middle: number; sides: number; along: number } {
    const [from, to] = this.#reach(line, rings), l = lengthOf(line), rest = forward ? l - to : from;
    let last = 0;
    for (let s = 0; s <= rest && s < last + 2 * side + 6; s += 0.5) {
      const p = pointAt(line, forward ? to + s : from - s);
      if ([side, -side].some((o) => within(rings, p.x + p.tz * o, p.z - p.tx * o))) last = s;
    }
    return { middle: rest, sides: rest - last, along: last };
  }

  /** Houses of a tile with at least two metres of a street inside, by the metre: the count of issue #76. Passages (`tile.gates`) are open. */
  blocked(tile: TileData): number[] {
    const b = tile.buildings, out: number[] = [];
    for (let p = 0; p < b.count; p++) {
      if (BUILDING_KINDS[b.kind[p]!] === 'roof' || b.minHeight[p]! > 2.5) continue;
      const rings = ringsOf(tile, p), gates = tile.gates?.filter((g) => g.building === p).flatMap((g) => g.area.map(outlineOf)) ?? [];
      let hits = 0;
      for (const e of this.through(tile, rings, 0.5)) {
        const line = this.line(e, tile.x, tile.z), l = lengthOf(line), n = Math.max(1, Math.round(l));
        for (let i = 0; i < n; i++) {
          const q = pointAt(line, ((i + 0.5) / n) * l);
          if (within(rings, q.x, q.z) && !gates.some((g) => within([g], q.x, q.z))) hits++;
        }
      }
      if (hits >= 2) out.push(b.osm[p]!);
    }
    return out;
  }
}

/** Half the track of a car, metres. */
const WHEEL = 0.9;

/** Places where a street that ran through a house still meets one of its walls (ax, az, bx, bz, and optionally lower and upper end): its middle and both wheels. World metres. */
export function collisions(streets: Streets, tile: TileData, was: readonly Outline[], walls: ReadonlyArray<readonly number[]>): Array<{ edge: number; x: number; z: number }> {
  const out: Array<{ edge: number; x: number; z: number }> = [];
  for (const edge of streets.through(tile, was, 0.5)) {
    const line = streets.line(edge, tile.x, tile.z);
    for (let i = 0; i + 2 < line.length; i += 2) for (const off of [-WHEEL, 0, WHEEL]) {
      const dx = line[i + 2]! - line[i]!, dz = line[i + 3]! - line[i + 1]!, l = Math.hypot(dx, dz) || 1, ax = line[i]! - (dz / l) * off, az = line[i + 1]! + (dx / l) * off;
      for (const [wx, wz, vx, vz, y0 = -Infinity, y1 = Infinity] of walls as Array<[number, number, number, number, number?, number?]>) {
        const ex = vx - wx, ez = vz - wz, det = dx * ez - dz * ex, t = ((wx - ax) * ez - (wz - az) * ex) / det, u = ((wx - ax) * dz - (wz - az) * dx) / det;
        if (!(t > 0.001 && t < 0.999 && u > 0 && u < 1)) continue;
        const x = ax + dx * t, z = az + dz * t, road = sampleHeight(tile.heights, x, z);
        if (y0 < road + 2.7 && y1 > road + 0.3) out.push({ edge, x: Math.round(tile.x + x), z: Math.round(tile.z + z) });
      }
    }
  }
  return out;
}

export const outlineOf = (xz: readonly number[]): Outline => ({ x: xz.filter((_, i) => i % 2 === 0), z: xz.filter((_, i) => i % 2) });

export function ringsOf(tile: TileData, p: number): Array<{ x: number[]; z: number[]; flags: number[] }> {
  const b = tile.buildings;
  return Array.from({ length: b.polyStart[p + 1]! - b.polyStart[p]! }, (_, k) => {
    const v0 = b.ringStart[b.polyStart[p]! + k]!, n = b.ringStart[b.polyStart[p]! + k + 1]! - v0, all = Array.from({ length: n }, (_, i) => v0 + i);
    return { x: all.map((v) => b.xz[v * 2]!), z: all.map((v) => b.xz[v * 2 + 1]!), flags: all.map((v) => b.edges[v]!) };
  });
}
