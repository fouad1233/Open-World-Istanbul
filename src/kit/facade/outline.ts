import type { TileBuildings } from '@contracts';

export interface Box { cx: number; cz: number; width: number; depth: number; /** Unit vector along the longer side. */ ux: number; uz: number }

/** Smallest rectangle around ring vertices `v0` to `v1` of an x, z array. */
export function smallestBox(xz: ArrayLike<number>, v0: number, v1: number): Box {
  let best: Box = { cx: xz[v0 * 2] ?? 0, cz: xz[v0 * 2 + 1] ?? 0, width: 0, depth: 0, ux: 1, uz: 0 }, least = Infinity;
  for (let v = v0; v < v1; v++) {
    const n = v + 1 < v1 ? v + 1 : v0, dx = xz[n * 2] - xz[v * 2], dz = xz[n * 2 + 1] - xz[v * 2 + 1], l = Math.hypot(dx, dz);
    if (l < 0.5) continue;
    const ux = dx / l, uz = dz / l;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (let k = v0; k < v1; k++) {
      const a = xz[k * 2] * ux + xz[k * 2 + 1] * uz, b = xz[k * 2 + 1] * ux - xz[k * 2] * uz;
      if (a < a0) a0 = a;
      if (a > a1) a1 = a;
      if (b < b0) b0 = b;
      if (b > b1) b1 = b;
    }
    const area = (a1 - a0) * (b1 - b0);
    if (area >= least - 0.01) continue;
    least = area;
    const a = (a0 + a1) / 2, b = (b0 + b1) / 2, long = a1 - a0 >= b1 - b0;
    best = { cx: a * ux - b * uz, cz: a * uz + b * ux, width: long ? a1 - a0 : b1 - b0, depth: long ? b1 - b0 : a1 - a0, ux: long ? ux : -uz, uz: long ? uz : ux };
  }
  return best;
}

/** One closed ring; edge i runs from vertex i to the next one. The solid side is on the left of the way on a map. */
export interface Ring { x: number[]; z: number[]; flags: number[]; hole: boolean }

/** Footprint of building `i` without repeated points. Rings that vanish are left out. */
export function ringsOf(b: TileBuildings, i: number): Ring[] {
  const out: Ring[] = [];
  for (let r = b.polyStart[i]; r < b.polyStart[i + 1]; r++) {
    const ring: Ring = { x: [], z: [], flags: [], hole: r > b.polyStart[i] };
    for (let v = b.ringStart[r]; v < b.ringStart[r + 1]; v++) {
      const x = b.xz[v * 2], z = b.xz[v * 2 + 1], n = ring.x.length;
      if (n && Math.hypot(x - ring.x[n - 1], z - ring.z[n - 1]) < 0.12) ring.flags[n - 1] |= b.edges[v] & 4;
      else {
        ring.x.push(x);
        ring.z.push(z);
        ring.flags.push(b.edges[v]);
      }
    }
    const n = ring.x.length;
    if (n > 1 && Math.hypot(ring.x[0] - ring.x[n - 1], ring.z[0] - ring.z[n - 1]) < 0.12) {
      ring.x.pop();
      ring.z.pop();
      ring.flags.pop();
    }
    if (ring.x.length > 2) out.push(ring);
    else if (!ring.hole) return [];
  }
  return out;
}

/**
 * Moves edge i of a ring inwards by `by[i]` metres (negative = outwards). Returns null when an edge would turn round
 * or nearly vanish, so callers keep the plain outline.
 */
export function shifted(ring: Pick<Ring, 'x' | 'z'>, by: ArrayLike<number>, shortest = 0.4): { x: number[]; z: number[] } | null {
  const { x, z } = ring, n = x.length, out = { x: new Array<number>(n), z: new Array<number>(n) };
  for (let i = 0; i < n; i++) {
    const h = (i + n - 1) % n, j = (i + 1) % n;
    let ax = x[i] - x[h], az = z[i] - z[h], bx = x[j] - x[i], bz = z[j] - z[i];
    const la = Math.hypot(ax, az), lb = Math.hypot(bx, bz);
    ax /= la; az /= la; bx /= lb; bz /= lb;
    // Inward normals: left of the way with z pointing south.
    const det = ax * bz - az * bx;
    if (Math.abs(det) < 0.12) {
      const d = Math.max(by[h], by[i]);
      out.x[i] = x[i] + bz * d;
      out.z[i] = z[i] - bx * d;
      if (by[h] !== by[i] && Math.abs(by[h] - by[i]) > 0.01) return null;
      continue;
    }
    // Point p + v with v·na = by[h], v·nb = by[i].
    out.x[i] = x[i] + (by[h] * bx - by[i] * ax) * (-1 / det);
    out.z[i] = z[i] + (by[h] * bz - by[i] * az) * (-1 / det);
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, dx = out.x[j] - out.x[i], dz = out.z[j] - out.z[i];
    const along = dx * (x[j] - x[i]) + dz * (z[j] - z[i]);
    if (along < 0 || Math.hypot(dx, dz) < Math.min(shortest, Math.hypot(x[j] - x[i], z[j] - z[i]) * 0.5)) return null;
  }
  return out;
}

/** True when the ring turns towards its solid side at vertex i. */
export function convexAt(ring: Pick<Ring, 'x' | 'z'>, i: number): boolean {
  const { x, z } = ring, n = x.length, h = (i + n - 1) % n, j = (i + 1) % n;
  return (x[i] - x[h]) * (z[j] - z[i]) - (z[i] - z[h]) * (x[j] - x[i]) < 0.02;
}
