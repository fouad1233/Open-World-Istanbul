import type { Vec3 } from '@contracts';
import { clamp } from '@core';

/** Metres between two samples. */
const STEP = 2;
/** Sideways acceleration a normal driver accepts, and gentle braking before a bend, m/s². */
const ACROSS = 2.6, BRAKING = 1.8;

export interface LinePoint {
  x: number;
  y: number;
  z: number;
  /** Unit vector of travel. */
  tx: number;
  tz: number;
  /** Rise per metre in the direction of travel. */
  slope: number;
}

/** The centreline of one edge: corners of the map rounded off, with the speed every bend allows. */
export class EdgeLine {
  readonly length: number;
  readonly #n: number;
  readonly #step: number;
  readonly #x: Float64Array;
  readonly #y: Float32Array;
  readonly #z: Float64Array;
  /** Metres per second allowed at a sample, braking distance included: along the points, and against them. */
  readonly #ahead: Float32Array;
  readonly #back: Float32Array;

  constructor(points: readonly Vec3[], length: number) {
    this.length = length;
    const n = (this.#n = Math.max(1, Math.round(length / STEP))), step = (this.#step = length / n);
    let x = new Float64Array(n + 1), z = new Float64Array(n + 1);
    const y = (this.#y = new Float32Array(n + 1));
    for (let i = 0, k = 1, from = 0, span = distance(points[0], points[1]); i <= n; i++) {
      const s = i * step;
      while (k < points.length - 1 && s > from + span) {
        from += span;
        k++;
        span = distance(points[k - 1], points[k]);
      }
      const t = span > 0 ? clamp((s - from) / span, 0, 1) : 0, a = points[k - 1], b = points[k];
      x[i] = a[0] + (b[0] - a[0]) * t;
      y[i] = a[1] + (b[1] - a[1]) * t;
      z[i] = a[2] + (b[2] - a[2]) * t;
    }
    for (let round = 0; round < 3; round++) {
      const nx = x.slice(), nz = z.slice();
      for (let i = 1; i < n; i++) {
        nx[i] = (x[i - 1] + 2 * x[i] + x[i + 1]) / 4;
        nz[i] = (z[i - 1] + 2 * z[i] + z[i + 1]) / 4;
      }
      [x, z] = [nx, nz];
    }
    this.#x = x;
    this.#z = z;
    const limit = new Float32Array(n + 1).fill(60);
    for (let i = 1; i < n; i++) {
      const ax = x[i] - x[i - 1], az = z[i] - z[i - 1], bx = x[i + 1] - x[i], bz = z[i + 1] - z[i];
      const bend = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz)) / step;
      if (bend > 1e-3) limit[i] = Math.max(2.5, Math.sqrt(ACROSS / bend));
    }
    this.#ahead = limit.slice();
    this.#back = limit;
    for (let i = n - 1; i >= 0; i--) this.#ahead[i] = Math.min(this.#ahead[i], Math.sqrt(this.#ahead[i + 1] ** 2 + 2 * BRAKING * step));
    for (let i = 1; i <= n; i++) this.#back[i] = Math.min(this.#back[i], Math.sqrt(this.#back[i - 1] ** 2 + 2 * BRAKING * step));
  }

  /** `s` along the points, `u` metres to the right of travel; `sign` -1 = travels against the points (`u` and the vector turn with it). */
  at(s: number, u: number, sign: 1 | -1, out: LinePoint): LinePoint {
    const n = this.#n, f = clamp(s / this.#step, 0, n), i = Math.min(n - 1, Math.floor(f)), t = f - i, X = this.#x, Y = this.#y, Z = this.#z;
    let tx = X[i + 1] - X[i], tz = Z[i + 1] - Z[i];
    const k = t < 0.5 ? Math.max(0, i - 1) : Math.min(n - 1, i + 1), w = Math.abs(t - 0.5);
    tx = tx * (1 - w) + (X[k + 1] - X[k]) * w;
    tz = tz * (1 - w) + (Z[k + 1] - Z[k]) * w;
    const l = Math.hypot(tx, tz) || 1;
    tx = (tx / l) * sign;
    tz = (tz / l) * sign;
    out.x = X[i] + (X[i + 1] - X[i]) * t - tz * u;
    out.z = Z[i] + (Z[i + 1] - Z[i]) * t + tx * u;
    out.y = Y[i] + (Y[i + 1] - Y[i]) * t;
    out.tx = tx;
    out.tz = tz;
    out.slope = ((Y[i + 1] - Y[i]) / this.#step) * sign;
    return out;
  }

  /** Speed the road allows here for somebody who wants to be slow enough at the next bend. */
  pace(s: number, sign: 1 | -1): number {
    const f = clamp(s / this.#step, 0, this.#n), table = sign === 1 ? this.#ahead : this.#back;
    return table[sign === 1 ? Math.floor(f) : Math.ceil(f)];
  }
}

function distance(a: Vec3, b: Vec3): number {
  return Math.hypot(b[0] - a[0], b[2] - a[2]);
}
