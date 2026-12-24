import type { Vec3, VehiclePhysics } from '@contracts';

export interface TrackSample {
  x: number;
  y: number;
  z: number;
  /** `rotation.y` of somebody who drives along. */
  yaw: number;
}

const STEP = 4;

/** Even spacing of about four metres; needed for bends and for quick lookups. */
function resample(points: readonly Vec3[]): Vec3[] {
  const out: Vec3[] = [points[0]!];
  let rest = STEP;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!, b = points[i]!, d = Math.hypot(b[0] - a[0], b[2] - a[2]);
    let at = rest;
    for (; at <= d; at += STEP) {
      const t = at / d;
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
    }
    rest = at - d;
  }
  return out;
}

/** Smooth line through a few places, for boats and aircraft. */
export function curve(via: readonly Vec3[], step = 12): Vec3[] {
  const out: Vec3[] = [], at = (i: number): Vec3 => via[Math.max(0, Math.min(via.length - 1, i))]!;
  for (let i = 0; i < via.length - 1; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)], n = Math.max(1, Math.round(Math.hypot(p2[0] - p1[0], p2[2] - p1[2]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, f = (a: number, b: number, c: number, d: number): number => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), f(p0[2], p1[2], p2[2], p3[2])]);
    }
  }
  out.push(via[via.length - 1]!);
  return out;
}

/** The line of a race: position, direction and sensible speed at every metre. */
export class Track {
  readonly points: readonly Vec3[];
  readonly length: number;

  constructor(points: readonly Vec3[]) {
    this.points = resample(points);
    this.length = (this.points.length - 1) * STEP;
  }

  at(s: number, side: number, out: TrackSample): TrackSample {
    const { points } = this, last = points.length - 1, f = Math.max(0, Math.min(last - 1e-6, s / STEP)), i = Math.floor(f), t = f - i;
    const a = points[i]!, b = points[i + 1]!, before = points[Math.max(0, i - 1)]!, after = points[Math.min(last, i + 2)]!;
    // Direction over three pieces: cars turn into a bend, they do not snap round a corner.
    const dx = after[0] - before[0], dz = after[2] - before[2], d = Math.hypot(dx, dz) || 1;
    out.x = a[0] + (b[0] - a[0]) * t - (dz / d) * side;
    out.y = a[1] + (b[1] - a[1]) * t;
    out.z = a[2] + (b[2] - a[2]) * t + (dx / d) * side;
    out.yaw = Math.atan2(-dx, -dz);
    return out;
  }

  /** Metres along the line of the closest point between `from - 40` and `from + ahead`. */
  progress(x: number, z: number, from: number, ahead = 160): number {
    let best = Infinity, s = from;
    for (let i = Math.max(0, Math.floor((from - 40) / STEP)), end = Math.min(this.points.length - 1, Math.ceil((from + ahead) / STEP)); i <= end; i++) {
      const p = this.points[i]!, d = (p[0] - x) ** 2 + (p[2] - z) ** 2;
      if (d < best) {
        best = d;
        s = i * STEP;
      }
    }
    return s;
  }

  /** Metres per second at every point for a very good driver of this vehicle. */
  speeds(physics: VehiclePhysics): Float32Array {
    const { points } = this, n = points.length, v = new Float32Array(n), top = (physics.topSpeedKmh / 3.6) * 0.92, h = handling(physics);
    for (let i = 0; i < n; i++) {
      const a = points[Math.max(0, i - 3)]!, b = points[i]!, c = points[Math.min(n - 1, i + 3)]!;
      const u = Math.atan2(b[0] - a[0], b[2] - a[2]), w = Math.atan2(c[0] - b[0], c[2] - b[2]), bend = Math.abs(Math.atan2(Math.sin(w - u), Math.cos(w - u)));
      v[i] = Math.max(h.least, Math.min(top, Math.sqrt((h.side * 3 * STEP) / Math.max(bend, 1e-3))));
    }
    v[0] = Math.min(v[0]!, h.start);
    for (let i = 1; i < n; i++) v[i] = Math.min(v[i]!, Math.sqrt(v[i - 1]! ** 2 + 2 * STEP * Math.min(h.push, h.power / Math.max(4, v[i - 1]!))));
    for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i]!, Math.sqrt(v[i + 1]! ** 2 + 2 * STEP * h.brake));
    return v;
  }
}

export function timeFor(speeds: Float32Array): number {
  let t = 0;
  for (let i = 1; i < speeds.length; i++) t += (2 * STEP) / Math.max(1, speeds[i - 1]! + speeds[i]!);
  return t;
}

export const speedAt = (speeds: Float32Array, s: number): number => speeds[Math.max(0, Math.min(speeds.length - 1, Math.round(s / STEP)))]!;

/** `power` = watts per kilogram, everything else m/s². */
function handling(p: VehiclePhysics): { side: number; push: number; brake: number; power: number; start: number; least: number } {
  switch (p.type) {
    case 'boat': return { side: 5, push: 4, brake: 3, power: (p.power * 1000 * 0.4) / p.mass, start: 2, least: 7 };
    case 'plane': return { side: 11, push: 4, brake: 3, power: 1000, start: (p.stallSpeedKmh / 3.6) * 1.6, least: (p.stallSpeedKmh / 3.6) * 1.3 };
    case 'helicopter': return { side: 7, push: 5, brake: 5, power: 1000, start: 5, least: 12 };
    case 'rail': return { side: 1.5, push: p.acceleration, brake: 1, power: 1000, start: 1, least: 4 };
    // The legs of a cyclist give more than a motor of that size for a while.
    case 'bicycle': return { side: 4, push: 1.6, brake: 4, power: Math.max(6, (p.power * 1000) / p.mass), start: 1, least: 3 };
    default: return { side: 7.5 * p.grip, push: 7 * p.grip, brake: 8 * p.grip, power: (p.power * 1000 * 0.75) / p.mass, start: 1, least: 4.5 };
  }
}
