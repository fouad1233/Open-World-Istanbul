import type { Lod, Vec2 } from '@contracts';

/** Corner of a cross-section, right half: half width, height above the rail, radius of the rounding. */
export type ProfileCorner = readonly [x: number, y: number, r?: number];

/** A point of the finished cross-section with its outward normal. A sharp corner gives two of them at the same height. */
export interface Station {
  x: number;
  y: number;
  nx: number;
  ny: number;
}

const ARC_STEPS = [5, 2, 1] as const;

/** Right half of a cross-section from the sill to the ridge. Heights must rise from corner to corner. */
export function profile(corners: readonly ProfileCorner[], lod: Lod = 0): Station[] {
  const out: Station[] = [];
  const normal = (a: Vec2, b: Vec2): Vec2 => {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  };
  const put = (x: number, y: number, n: Vec2): void => void out.push({ x: Math.max(0, x), y, nx: n[0], ny: n[1] });
  corners.forEach(([x, y, r = 0], i) => {
    const before = corners[i - 1], after = corners[i + 1];
    if (!before) return put(x, y, normal([x, y], [after![0], after![1]]));
    const n0 = normal([before[0], before[1]], [x, y]);
    if (!after) return put(x, y, n0);
    const n1 = normal([x, y], [after[0], after[1]]);
    const turn = Math.acos(Math.min(1, Math.max(-1, n0[0] * n1[0] + n0[1] * n1[1])));
    if (r <= 0 || turn < 0.01) {
      put(x, y, n0);
      put(x, y, n1);
      return;
    }
    const la = Math.hypot(x - before[0], y - before[1]), lb = Math.hypot(after[0] - x, after[1] - y);
    const t = Math.min(r * Math.tan(turn / 2), la * 0.499, lb * 0.499), k = t / Math.tan(turn / 2);
    const start: Vec2 = [x - ((x - before[0]) / la) * t, y - ((y - before[1]) / la) * t];
    const centre: Vec2 = [start[0] - n0[0] * k, start[1] - n0[1] * k];
    const steps = Math.max(1, Math.min(ARC_STEPS[lod], Math.ceil((turn / 0.2) * (lod === 0 ? 1 : 0.5))));
    const [a0, a1] = [Math.atan2(n0[1], n0[0]), Math.atan2(n1[1], n1[0])];
    for (let s = 0; s <= steps; s++) {
      const a = a0 + ((a1 - a0) * s) / steps, n: Vec2 = [Math.cos(a), Math.sin(a)];
      put(centre[0] + n[0] * k, centre[1] + n[1] * k, n);
    }
  });
  return out;
}

/** The cross-section at a height, between two stations. */
export function stationAt(stations: readonly Station[], y: number): Station {
  const last = stations[stations.length - 1]!;
  if (y <= stations[0]!.y) return { ...stations[0]!, y };
  for (let i = 0; i < stations.length - 1; i++) {
    const a = stations[i]!, b = stations[i + 1]!;
    if (y > b.y || b.y - a.y < 1e-6) continue;
    const t = (y - a.y) / (b.y - a.y), nx = a.nx + (b.nx - a.nx) * t, ny = a.ny + (b.ny - a.ny) * t, l = Math.hypot(nx, ny) || 1;
    return { x: a.x + (b.x - a.x) * t, y, nx: nx / l, ny: ny / l };
  }
  return { ...last };
}

/** Smooth curve through points with rising x: value and slope. */
export function smoothCurve(points: readonly Vec2[]): (x: number) => readonly [value: number, slope: number] {
  const n = points.length;
  if (n === 1) return () => [points[0]![1], 0];
  const d = points.slice(1).map((p, i) => (p[1] - points[i]![1]) / (p[0] - points[i]![0]));
  // Harmonic mean of the neighbours: never overshoots, so a nose cannot bulge past its points.
  const m = points.map((_, i) => (i === 0 ? d[0]! : i === n - 1 ? d[n - 2]! : d[i - 1]! * d[i]! <= 0 ? 0 : (2 * d[i - 1]! * d[i]!) / (d[i - 1]! + d[i]!)));
  return (x) => {
    if (x <= points[0]![0]) return [points[0]![1], 0];
    if (x >= points[n - 1]![0]) return [points[n - 1]![1], 0];
    let i = 0;
    while (x > points[i + 1]![0]) i++;
    const [x0, y0] = points[i]!, [x1, y1] = points[i + 1]!, h = x1 - x0, t = (x - x0) / h, a = m[i]! * h, b = m[i + 1]! * h;
    const c2 = 3 * (y1 - y0) - 2 * a - b, c3 = 2 * (y0 - y1) + a + b;
    return [y0 + t * (a + t * (c2 + t * c3)), (a + t * (2 * c2 + 3 * t * c3)) / h];
  };
}
