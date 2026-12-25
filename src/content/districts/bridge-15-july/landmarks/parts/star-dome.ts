import type { Vec2, Vec3 } from '@contracts';

/** Half ellipsoid with fivefold symmetry; azimuth 0 looks to the front (-Z) and grows to the right (+X). */
export interface DomeShape { r: number; rise: number; base: number }

const DEG = Math.PI / 180;
/** Five arches at 0, 72, 144 ...; the legs stand between them. */
export const ARCH = { step: 72 * DEG, half: 27 * DEG, peak: 45 * DEG } as const;

export function domePoint(d: DomeShape, az: number, el: number, out = 0): Vec3 {
  const c = Math.cos(el) * (d.r + out);
  return [c * Math.sin(az), d.base + Math.sin(el) * (d.rise + out), -c * Math.cos(az)];
}

/** Elevation of the edge of the arch openings at an azimuth; 0 over the legs. */
export function archEdge(az: number): number {
  const k = Math.round(az / ARCH.step), t = Math.abs(az - k * ARCH.step) / ARCH.half;
  return t >= 1 ? 0 : ARCH.peak * (1 - t) ** 0.62;
}

/** Bars of a geodesic dome (icosahedron with a corner on top, every edge cut into `n`), as pairs of [azimuth, elevation]; what lies in the openings is cut off. */
export function geodesicBars(n: number): Array<[Vec2, Vec2]> {
  const ring = Math.atan(0.5), corner = (az: number, el: number): Vec3 => [Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)];
  const top: Vec3 = [0, 1, 0], upper = (i: number): Vec3 => corner((i + 0.5) * ARCH.step, ring), lower = (i: number): Vec3 => corner(i * ARCH.step, -ring);
  const bars = new Map<string, [Vec2, Vec2]>();
  const polar = (v: Vec3): Vec2 => { const l = Math.hypot(...v); return [Math.atan2(v[0], -v[2]), Math.asin(v[1] / l)]; };
  const free = ([az, el]: Vec2): boolean => el > archEdge(az) && el > 0;
  const add = (p: Vec3, q: Vec3): void => {
    const name = [p, q].map((v) => v.map((c) => c.toFixed(3)).join()).sort().join('|').replaceAll('-0.000', '0.000');
    let a = polar(p), b = polar(q);
    if (bars.has(name) || (!free(a) && !free(b))) return;
    if (!free(a)) [a, b] = [b, a];
    if (!free(b)) {
      // Cut the bar where it meets the arch.
      let inside = 0, outside = 1;
      const mid = (t: number): Vec2 => polar(p.map((c, i) => (free(polar(p)) ? c + (q[i]! - c) * t : q[i]! + (c - q[i]!) * t)) as unknown as Vec3);
      for (let i = 0; i < 12; i++) { const t = (inside + outside) / 2; if (free(mid(t))) inside = t; else outside = t; }
      b = mid(inside);
    }
    bars.set(name, [a, b]);
  };
  const face = (a: Vec3, b: Vec3, c: Vec3): void => {
    const at = (i: number, j: number): Vec3 => [0, 1, 2].map((k) => a[k]! + ((b[k]! - a[k]!) * i + (c[k]! - a[k]!) * j) / n) as unknown as Vec3;
    for (let i = 0; i < n; i++) for (let j = 0; i + j < n; j++) add(at(i, j), at(i + 1, j)), add(at(i, j), at(i, j + 1)), add(at(i + 1, j), at(i, j + 1));
  };
  for (let i = 0; i < 5; i++) face(top, upper(i), upper(i + 1)), face(upper(i), lower(i + 1), upper(i + 1)), face(upper(i), lower(i), lower(i + 1));
  return [...bars.values()];
}

/** Corners of a star seen from above, first point to the front. */
export function star(points: number, r: number, inner: number, turn = 0): Vec2[] {
  return Array.from({ length: points * 2 }, (_, i) => {
    const a = turn + (i * Math.PI) / points, l = i % 2 ? inner : r;
    return [l * Math.sin(a), -l * Math.cos(a)] as Vec2;
  });
}
