import type { RoadData } from '../../../../kit/world/decode-roads.ts';
import type { Rect } from '../projection.ts';

const CELL = 512;

/** Finds the road pieces of a box and the piece nearest to a point. */
export class RoadIndex {
  readonly roads: RoadData;
  /** x0, z0, x1, z1 per edge. */
  readonly #box: Float32Array;
  readonly #cells = new Map<number, number[]>();
  readonly #stamp: Uint32Array;
  #query = 0;

  constructor(roads: RoadData) {
    this.roads = roads;
    const { count, start } = roads.edges, p = roads.points.xz;
    this.#box = new Float32Array(count * 4);
    this.#stamp = new Uint32Array(count);
    for (let e = 0; e < count; e++) {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (let i = start[e] * 2; i < start[e + 1] * 2; i += 2) {
        x0 = Math.min(x0, p[i]);
        x1 = Math.max(x1, p[i]);
        z0 = Math.min(z0, p[i + 1]);
        z1 = Math.max(z1, p[i + 1]);
      }
      this.#box.set([x0, z0, x1, z1], e * 4);
      for (let cz = Math.floor(z0 / CELL); cz <= Math.floor(z1 / CELL); cz++) for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) {
        const key = cz * 65536 + cx, list = this.#cells.get(key);
        if (list) list.push(e);
        else this.#cells.set(key, [e]);
      }
    }
  }

  in(box: Rect, wanted: (edge: number) => boolean): number[] {
    const out: number[] = [], b = this.#box, stamp = ++this.#query;
    for (let cz = Math.floor(box.z0 / CELL); cz <= Math.floor(box.z1 / CELL); cz++) for (let cx = Math.floor(box.x0 / CELL); cx <= Math.floor(box.x1 / CELL); cx++) {
      for (const e of this.#cells.get(cz * 65536 + cx) ?? []) {
        if (this.#stamp[e] === stamp) continue;
        this.#stamp[e] = stamp;
        if (b[e * 4] <= box.x1 && b[e * 4 + 2] >= box.x0 && b[e * 4 + 1] <= box.z1 && b[e * 4 + 3] >= box.z0 && wanted(e)) out.push(e);
      }
    }
    return out;
  }

  /** `at` = point number before the hit, `t` = share of the way to the next one. */
  nearest(x: number, z: number, wanted: (edge: number) => boolean, reach = 1500): { edge: number; at: number; t: number; x: number; z: number; distance: number } | null {
    const { start } = this.roads.edges, p = this.roads.points.xz;
    for (let r = 60; ; r = Math.min(r * 3, reach)) {
      let best: { edge: number; at: number; t: number; x: number; z: number; distance: number } | null = null;
      for (const e of this.in({ x0: x - r, z0: z - r, x1: x + r, z1: z + r }, wanted)) for (let i = start[e]; i < start[e + 1] - 1; i++) {
        const ax = p[i * 2], az = p[i * 2 + 1], dx = p[i * 2 + 2] - ax, dz = p[i * 2 + 3] - az, l = dx * dx + dz * dz;
        const t = l ? Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / l)) : 0, hx = ax + dx * t, hz = az + dz * t, distance = Math.hypot(hx - x, hz - z);
        if (distance < (best?.distance ?? r)) best = { edge: e, at: i, t, x: hx, z: hz, distance };
      }
      if (best || r >= reach) return best;
    }
  }
}
