/** The shape of a car seen from above: half an outline that runs from the middle of the nose around the side to the middle of the tail. */
import type { Vec2 } from '@contracts';
import { clamp, lerp, sampleTable, type Curve } from './curve.ts';

export interface PlanOptions {
  /** z of the most forward and the most backward point. */
  front: number;
  back: number;
  /** Half width along z. */
  width: Curve;
  /** How far the corners of the nose lie behind its middle, and the radius of the corner. */
  noseBow: number;
  noseCorner: number;
  tailBow: number;
  tailCorner: number;
  /** Shape of the bow: 2 = arc, 3 = flat middle. */
  bowPower?: number;
}

const STEP = 0.01;

/** Arc-length table of the right half (x >= 0). */
export class PlanCurve {
  readonly length: number;
  /** Arc length at the middle of the front and of the rear corner. */
  readonly corner: readonly [number, number];
  /** Arc length where the sides begin and end. */
  readonly side: readonly [number, number];
  readonly #x: Float64Array;
  readonly #z: Float64Array;

  constructor(o: PlanOptions) {
    const power = o.bowPower ?? 2.2;
    const wf = o.width(o.front + o.noseBow), wb = o.width(o.back - o.tailBow);
    const nose: Vec2[] = [], tail: Vec2[] = [];
    for (let i = 0; i <= 60; i++) {
      const t = i / 60;
      nose.push([wf * t, o.front + o.noseBow * t ** power]);
      tail.push([wb * t, o.back - o.tailBow * t ** power]);
    }
    const zf = o.front + o.noseBow, zb = o.back - o.tailBow;
    const flank: Vec2[] = Array.from({ length: 121 }, (_, i) => {
      const z = lerp(zf, zb, i / 120);
      return [o.width(z), z];
    });
    const a = fillet(nose, flank, o.noseCorner), b = fillet(a, tail.reverse(), o.tailCorner);
    const pts = resample(b, STEP);
    const [x, z] = [soften(pts.map((p) => p[0]), true), soften(pts.map((p) => p[1]), false)];
    x[0] = x[x.length - 1] = 0;
    // Softening moves the points a little; measure again.
    const again = resample(Array.from(x, (v, i): Vec2 => [v, z[i]!]), STEP);
    this.#x = Float64Array.from(again, (p) => p[0]);
    this.#z = Float64Array.from(again, (p) => p[1]);
    this.length = (again.length - 1) * STEP;
    const turn = (from: number, to: number, slope: number): number => {
      for (let i = from; i !== to; i += Math.sign(to - from)) {
        const dx = this.#x[i + 1]! - this.#x[i]!, dz = this.#z[i + 1]! - this.#z[i]!;
        if (dz > Math.abs(dx) * slope) return i * STEP;
      }
      return to * STEP;
    };
    const last = again.length - 2;
    this.corner = [turn(0, last, 1), turn(last, 0, 1)];
    this.side = [turn(0, last, 5), turn(last, 0, 5)];
  }

  x(s: number): number {
    return s < 0 ? -this.x(-s) : sampleTable(this.#x, clamp(s / STEP, 0, this.#x.length - 1));
  }

  z(s: number): number {
    return sampleTable(this.#z, clamp(Math.abs(s) / STEP, 0, this.#z.length - 1));
  }

  /** Arc length at a given z; z grows all the way from nose to tail. */
  sAt(z: number): number {
    let lo = 0, hi = this.length;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (this.z(mid) < z) lo = mid;
      else hi = mid;
    }
    return (lo + hi) / 2;
  }

  /** Half width at a given z. */
  xAt(z: number): number {
    return this.x(this.sAt(z));
  }

  /** Grid lines: `step` along the sides, denser around the corners. */
  lines(step: number): number[] {
    const out: number[] = [];
    let s = 0;
    while (s < this.length - 1e-6) {
      out.push(s);
      const bend = Math.abs(this.#heading(s + 0.04) - this.#heading(s - 0.0));
      s += clamp(step * clamp(0.1 / (bend + 0.02), 0.35, 1.3), step * 0.35, step * 1.3);
    }
    out.push(this.length);
    return out;
  }

  #heading(s: number): number {
    const a = clamp(s, 0, this.length - 0.02);
    return Math.atan2(this.z(a + 0.02) - this.z(a), this.x(a + 0.02) - this.x(a));
  }
}

/** Joins two polylines at the point where they meet with a soft corner. */
function fillet(a: readonly Vec2[], b: readonly Vec2[], radius: number): Vec2[] {
  const p = a[a.length - 1]!;
  const r = Math.max(radius, 0.01);
  const cut = (line: readonly Vec2[]): { at: Vec2; rest: Vec2[] } => {
    // `line` starts at the corner.
    let run = 0;
    for (let i = 1; i < line.length; i++) {
      const [q0, q1] = [line[i - 1]!, line[i]!];
      const l = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]);
      if (run + l >= r) {
        const t = (r - run) / l;
        return { at: [lerp(q0[0], q1[0], t), lerp(q0[1], q1[1], t)], rest: line.slice(i) as Vec2[] };
      }
      run += l;
    }
    return { at: line[line.length - 1]!, rest: [] };
  };
  const before = cut([...a].reverse()), after = cut(b);
  const arc = Array.from({ length: 21 }, (_, i): Vec2 => {
    const t = i / 20, q = 1 - t;
    // Weighted towards the corner: rounder than a parabola.
    const w = 1.15, d = q * q + 2 * w * q * t + t * t;
    return [(q * q * before.at[0] + 2 * w * q * t * p[0] + t * t * after.at[0]) / d, (q * q * before.at[1] + 2 * w * q * t * p[1] + t * t * after.at[1]) / d];
  });
  return [...before.rest.reverse(), ...arc, ...after.rest];
}

function resample(p: readonly Vec2[], step: number): Vec2[] {
  const run = [0];
  for (let i = 1; i < p.length; i++) run.push(run[i - 1]! + Math.hypot(p[i]![0] - p[i - 1]![0], p[i]![1] - p[i - 1]![1]));
  const total = run[run.length - 1]!, n = Math.max(8, Math.round(total / step));
  const out: Vec2[] = [];
  let k = 0;
  for (let i = 0; i <= n; i++) {
    const s = (total * i) / n;
    while (k < p.length - 2 && run[k + 1]! < s) k++;
    const l = run[k + 1]! - run[k]!;
    const t = l > 1e-12 ? (s - run[k]!) / l : 0;
    out.push([lerp(p[k]![0], p[k + 1]![0], t), lerp(p[k]![1], p[k + 1]![1], t)]);
  }
  return out;
}

/** Blurs a coordinate over about 6 cm, mirrored at both ends so that the curve crosses the centre line squarely: x changes its sign there, z does not. */
function soften(v: readonly number[], isX: boolean): Float64Array {
  let y = Float64Array.from(v);
  const n = y.length;
  const at = (a: Float64Array, i: number): number => (i < 0 ? (isX ? -a[-i]! : a[-i]!) : i >= n ? (isX ? -a[2 * n - 2 - i]! : a[2 * n - 2 - i]!) : a[i]!);
  for (let pass = 0; pass < 3; pass++) {
    const s = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      let sum = 0;
      for (let k = -3; k <= 3; k++) sum += at(y, i + k);
      s[i] = sum / 7;
    }
    y = s;
  }
  return y;
}
