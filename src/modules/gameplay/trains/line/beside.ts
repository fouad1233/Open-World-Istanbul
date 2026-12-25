import type { RailWay } from '@contracts/ext/rails.ts';
import type { Tracks } from './circuit.ts';

/** Metres between two samples. */
const STEP = 10;
/** Tracks nearer than this are one track: trains cannot pass each other there. */
export const SINGLE = 1.2;

/** Where the other direction runs, seen from one way, and how far trains have to lean out of the middle to pass each other. */
export class Beside {
  /** Sideways metres to the other track, + = right; NaN = not on the same level. */
  readonly aside: Float32Array;
  readonly #shift: Float32Array;

  constructor(tracks: Tracks, way: RailWay, other: RailWay, width: number) {
    const n = Math.ceil(way.length / STEP) + 1, p = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, q = { ...p }, need = width + 0.35;
    this.aside = new Float32Array(n);
    let near = other.length, wide = other.length;
    const raw = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      tracks.sample(way.id, i * STEP, p);
      let best = near, least = Infinity;
      for (const by of [Math.max(6, wide / 200), 1, 0.2]) {
        const centre = best, reach = by === 1 ? 7 : by === 0.2 ? 1 : wide;
        for (let s = Math.max(0, centre - reach); s <= Math.min(other.length, centre + reach); s += by) {
          tracks.sample(other.id, s, q);
          const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2;
          if (d < least) [best, least] = [s, d];
        }
      }
      tracks.sample(other.id, best, q);
      const side = (q.x - p.x) * Math.cos(p.yaw) - (q.z - p.z) * Math.sin(p.yaw), level = Math.abs(q.y - p.y) < 3;
      this.aside[i] = level ? side : Number.NaN;
      const d = Math.abs(side);
      raw[i] = level && d >= SINGLE && d < need ? (-Math.sign(side) * (need - d)) / 2 : 0;
      near = best;
      wide = 60;
    }
    // Widest need of the neighbourhood, then rounded: a train glides aside over 30 m.
    const most = raw.map((_, i) => {
      let m = 0;
      for (let k = -3; k <= 3; k++) if (Math.abs(raw[i + k] ?? 0) > Math.abs(m)) m = raw[i + k]!;
      return m;
    });
    this.#shift = most.map((_, i) => {
      let sum = 0;
      for (let k = -2; k <= 2; k++) sum += most[Math.min(n - 1, Math.max(0, i + k))]!;
      return sum / 5;
    });
  }

  shift(s: number): number {
    const x = Math.min(Math.max(s / STEP, 0), this.#shift.length - 1), i = Math.min(this.#shift.length - 2, Math.floor(x)), t = x - i;
    return this.#shift[i]! * (1 - t) + this.#shift[i + 1]! * t;
  }
  at(s: number): number {
    return this.aside[Math.min(this.aside.length - 1, Math.max(0, Math.round(s / STEP)))]!;
  }

  /** Metres from the start of the way on which both directions share one track. */
  singleFromStart(): number {
    let i = 0;
    while (i < this.aside.length && Math.abs(this.aside[i]!) < SINGLE) i++;
    return i === this.aside.length ? 0 : i * STEP;
  }
}
