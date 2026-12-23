import type { Relief } from './relief.ts';
import { CELL } from './relief.ts';

/**
 * Places along a straight line (0..1, both ends included) where a strip on the ground has to bend with the terrain.
 * `step` adds places at least every so many metres where `dense` says so.
 */
export function stations(ax: number, az: number, bx: number, bz: number, relief: Relief, tolerance = 0.004, step = 0): number[] {
  const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz), cuts: number[] = [];
  const across = (from: number, delta: number): void => {
    if (Math.abs(delta) < 1e-6) return;
    const a = from / CELL, b = (from + delta) / CELL, low = Math.min(a, b), high = Math.max(a, b);
    for (let k = Math.floor(low) + 1; k < high; k++) cuts.push((k - a) / (b - a));
  };
  across(ax, dx);
  across(az, dz);
  across(ax + az, dx + dz);
  if (step) for (let s = step; s < length - step / 2; s += step) cuts.push(s / length);
  cuts.sort((p, q) => p - q);
  const out = [0], h = (t: number): number => relief.height(ax + dx * t, az + dz * t);
  if (step) for (const t of cuts) if (t - out[out.length - 1] > 0.02 / length) out.push(t);
  if (!step) {
    // Leave out bends too small to see: the straight line from the last station must stay close to all of them.
    let from = 0, y0 = h(0);
    const heights = cuts.map(h);
    heights.push(h(1));
    cuts.push(1);
    for (let i = 1; i < cuts.length; i++) {
      const slope = (heights[i] - y0) / (cuts[i] - from);
      let fits = true;
      for (let k = i - 1; k >= 0 && cuts[k] > from && fits; k--) fits = Math.abs(y0 + slope * (cuts[k] - from) - heights[k]) < tolerance;
      if (!fits) {
        from = cuts[i - 1];
        y0 = heights[i - 1];
        out.push(from);
      }
    }
  }
  if (1 - out[out.length - 1] < 1e-6 && out.length > 1) out.pop();
  out.push(1);
  return out;
}

/** Joins straight pieces: for every corner the sideways direction (to the right of travel) and how far to go for one metre of offset. */
export function mitres(points: ArrayLike<number>, closed: boolean, limit = 2.5): Float64Array {
  const n = points.length / 2, out = new Float64Array(n * 2);
  for (let i = 0; i < n; i++) {
    const p = i > 0 ? i - 1 : closed ? n - 1 : -1, q = i < n - 1 ? i + 1 : closed ? 0 : -1;
    let ax = 0, az = 0, bx = 0, bz = 0;
    if (p >= 0) {
      const dx = points[i * 2] - points[p * 2], dz = points[i * 2 + 1] - points[p * 2 + 1], l = Math.hypot(dx, dz) || 1;
      ax = -dz / l, az = dx / l;
    }
    if (q >= 0) {
      const dx = points[q * 2] - points[i * 2], dz = points[q * 2 + 1] - points[i * 2 + 1], l = Math.hypot(dx, dz) || 1;
      bx = -dz / l, bz = dx / l;
    }
    if (p < 0) ax = bx, az = bz;
    if (q < 0) bx = ax, bz = az;
    const mx = ax + bx, mz = az + bz, k = mx * mx + mz * mz;
    // |m| = 2 cos(half the turn); one metre of offset needs m / |m|² · 2.
    const f = k < 1e-6 ? 0 : 2 / k, stretch = Math.sqrt(k) * f;
    const cut = stretch > limit ? limit / stretch : 1;
    out[i * 2] = k < 1e-6 ? ax : mx * f * cut;
    out[i * 2 + 1] = k < 1e-6 ? az : mz * f * cut;
  }
  return out;
}

/**
 * Leaves out corners that are less than `tolerance` metres beside the straight line between their neighbours. The map
 * draws round corners with far more points than anybody can see.
 */
export function simplify(points: ArrayLike<number>, tolerance: number, closed: boolean): number[] {
  const n = points.length / 2;
  if (n < (closed ? 5 : 3)) return Array.from(points);
  const out: number[] = [], P = (i: number): number => (i % n) * 2, last = closed ? n : n - 1;
  let from = 0;
  if (closed) {
    // Start at a corner that surely stays: the one farthest from the first.
    let far = 0;
    for (let i = 1; i < n; i++) {
      const d = (points[i * 2] - points[0]) ** 2 + (points[i * 2 + 1] - points[1]) ** 2;
      if (d > far) far = d, from = i;
    }
  }
  const start = from, end = start + last;
  out.push(points[P(from)], points[P(from) + 1]);
  while (from < end) {
    let to = from + 1;
    for (let next = from + 2; next <= end && next - from < 40; next++) {
      const ax = points[P(from)], az = points[P(from) + 1], dx = points[P(next)] - ax, dz = points[P(next) + 1] - az, l = Math.hypot(dx, dz);
      let fits = l > 1e-6;
      for (let k = from + 1; k < next && fits; k++) {
        const px = points[P(k)] - ax, pz = points[P(k) + 1] - az, t = (px * dx + pz * dz) / l;
        fits = Math.abs(px * dz - pz * dx) < tolerance * l && t > -tolerance && t < l + tolerance;
      }
      if (!fits) break;
      to = next;
    }
    from = to;
    if (!closed || from < end) out.push(points[P(from)], points[P(from) + 1]);
  }
  return out;
}
