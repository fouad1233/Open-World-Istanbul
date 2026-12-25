import type { Vec3 } from '@contracts';
import { clamp, lerp } from '../../core/math/scalar.ts';

/** Corners sharper than this stay sharp, flatter ones are shaded round. */
const SOFT = Math.cos((40 * Math.PI) / 180);

/** A place on a `PlanLine`. */
export interface LinePoint {
  x: number;
  /** Ground under the wall. */
  y: number;
  z: number;
  /** Offset for one metre outwards; longer than 1 at corners so that both faces stay parallel to the line. */
  mx: number;
  mz: number;
  /** Shading normal. */
  nx: number;
  nz: number;
  /** Direction of travel. */
  tx: number;
  tz: number;
}

interface Segment { a: Vec3; b: Vec3; s: number; length: number; t: [number, number]; n: [number, number]; ma: [number, number]; mb: [number, number]; na: [number, number]; nb: [number, number] }

/**
 * The foot of a wall in plan: a line over uneven ground, measured in metres `s` from its start. The outside lies to the
 * right of the way, so `s` grows from left to right for somebody who stands outside, and a closed line runs counter-clockwise from above.
 */
export class PlanLine {
  readonly length: number;
  readonly closed: boolean;
  /** `s` of every corner, both ends included. */
  readonly corners: readonly number[];
  readonly #segments: Segment[] = [];

  constructor(path: readonly Vec3[], closed = false) {
    this.closed = closed;
    const n = path.length, count = closed ? n : n - 1;
    let s = 0;
    for (let i = 0; i < count; i++) {
      const a = path[i]!, b = path[(i + 1) % n]!, dx = b[0] - a[0], dz = b[2] - a[2], length = Math.hypot(dx, dz);
      if (length < 1e-4) continue;
      const t: [number, number] = [dx / length, dz / length], m: [number, number] = [-t[1], t[0]];
      this.#segments.push({ a, b, s, length, t, n: m, ma: m, mb: m, na: m, nb: m });
      s += length;
    }
    this.length = s;
    const q = this.#segments;
    if (!q.length) throw new Error('a wall needs a path of at least two different points');
    this.corners = [...q.map((g) => g.s), s];
    for (let i = closed ? 0 : 1; i < q.length; i++) {
      const p = q[(i + q.length - 1) % q.length]!, g = q[i]!, cos = p.n[0] * g.n[0] + p.n[1] * g.n[1], k = 1 / Math.max(0.3, 1 + cos);
      const m: [number, number] = [(p.n[0] + g.n[0]) * k, (p.n[1] + g.n[1]) * k];
      p.mb = g.ma = m;
      if (cos > SOFT) {
        const l = Math.hypot(m[0], m[1]);
        p.nb = g.na = [m[0] / l, m[1] / l];
      }
    }
  }

  /** The place `s` metres along. At a corner `side` tells whether the wall before (-1) or after (1) it is meant. */
  at(s: number, side: -1 | 1 = 1): LinePoint {
    const q = this.#segments;
    let i = 0;
    while (i < q.length - 1 && (side > 0 ? s >= q[i + 1]!.s - 1e-6 : s > q[i + 1]!.s + 1e-6)) i++;
    const g = q[i]!, f = clamp((s - g.s) / g.length, 0, 1);
    return {
      x: lerp(g.a[0], g.b[0], f), y: lerp(g.a[1], g.b[1], f), z: lerp(g.a[2], g.b[2], f),
      mx: lerp(g.ma[0], g.mb[0], f), mz: lerp(g.ma[1], g.mb[1], f), nx: lerp(g.na[0], g.nb[0], f), nz: lerp(g.na[1], g.nb[1], f), tx: g.t[0], tz: g.t[1],
    };
  }

  /** The point at `s`, height `y` and `out` metres in front of the line. */
  point(s: number, y: number, out = 0): Vec3 {
    const p = this.at(s);
    return [p.x + p.mx * out, y, p.z + p.mz * out];
  }

  /** Frame for something that hangs on the wall and looks outwards. */
  frame(s: number, y: number, out = 0): { x: number; y: number; z: number; ry: number } {
    const p = this.at(s), [x, , z] = [p.x + p.mx * out, y, p.z + p.mz * out];
    return { x, y, z, ry: Math.atan2(-p.nx, -p.nz) };
  }

  /** A line `out` metres in front of (or behind) this one; `ground` gives the height there. */
  offset(out: number, ground?: (x: number, z: number) => number): Vec3[] {
    return this.corners.slice(0, this.closed ? -1 : undefined).map((s, i, all) => {
      const p = this.at(s, i === all.length - 1 && !this.closed ? -1 : 1), x = p.x + p.mx * out, z = p.z + p.mz * out;
      return [x, ground ? ground(x, z) : p.y, z];
    });
  }

  /** Evenly spread places at distances of about `step`, half a step away from the ends. */
  spread(step: number, from = 0, to = this.length): number[] {
    const n = Math.max(1, Math.round((to - from) / step));
    return Array.from({ length: n }, (_, i) => from + ((i + 0.5) * (to - from)) / n);
  }
}
