import type { Vec3 } from '@contracts';

/** Arc-length parametrised 3D polyline: roads, rails, ferry routes, camera paths. */
export class Polyline {
  readonly points: ReadonlyArray<Vec3>;
  /** Distance from the start to every point. */
  readonly distances: Float64Array;
  readonly length: number;

  constructor(points: ReadonlyArray<Vec3>) {
    if (points.length < 2) throw new Error('Polyline needs at least two points');
    this.points = points;
    this.distances = new Float64Array(points.length);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1]!, b = points[i]!;
      this.distances[i] = this.distances[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    }
    this.length = this.distances[points.length - 1]!;
  }

  /** Index of the segment that contains `s`. */
  segmentAt(s: number): number {
    let lo = 0, hi = this.points.length - 2;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (this.distances[mid]! <= s) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  }

  /** Position and travel direction at distance `s` (clamped). */
  sample(s: number, out: { x: number; y: number; z: number; yaw: number; pitch?: number } = { x: 0, y: 0, z: 0, yaw: 0 }) {
    const d = Math.min(Math.max(s, 0), this.length);
    const i = this.segmentAt(d);
    const a = this.points[i]!, b = this.points[i + 1]!;
    const span = this.distances[i + 1]! - this.distances[i]!;
    const t = span > 0 ? (d - this.distances[i]!) / span : 0;
    out.x = a[0] + (b[0] - a[0]) * t;
    out.y = a[1] + (b[1] - a[1]) * t;
    out.z = a[2] + (b[2] - a[2]) * t;
    out.yaw = Math.atan2(-(b[0] - a[0]), -(b[2] - a[2]));
    out.pitch = Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2]));
    return out;
  }

  /** Closest point in plan view. */
  closest(x: number, z: number): { s: number; distance: number; x: number; y: number; z: number } {
    let best = Infinity, bs = 0, bx = 0, by = 0, bz = 0;
    for (let i = 0; i < this.points.length - 1; i++) {
      const a = this.points[i]!, b = this.points[i + 1]!;
      const dx = b[0] - a[0], dz = b[2] - a[2];
      const l2 = dx * dx + dz * dz;
      const t = l2 > 0 ? Math.min(1, Math.max(0, ((x - a[0]) * dx + (z - a[2]) * dz) / l2)) : 0;
      const px = a[0] + dx * t, pz = a[2] + dz * t;
      const d2 = (x - px) ** 2 + (z - pz) ** 2;
      if (d2 < best) {
        best = d2;
        bs = this.distances[i]! + (this.distances[i + 1]! - this.distances[i]!) * t;
        bx = px;
        by = a[1] + (b[1] - a[1]) * t;
        bz = pz;
      }
    }
    return { s: bs, distance: Math.sqrt(best), x: bx, y: by, z: bz };
  }
}
