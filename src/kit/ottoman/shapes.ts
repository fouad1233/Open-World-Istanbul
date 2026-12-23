import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';

const TAU = Math.PI * 2;

/** Cornice profiles, x = outwards, y = up. */
export const CORNICE: readonly Vec2[] = [[0, 0], [0.18, 0.12], [0.18, 0.22], [0.42, 0.45], [0.42, 0.6], [0, 0.68]];
const CORNICE_FAR: readonly Vec2[] = [[0, 0], [0.42, 0.45], [0, 0.68]];
/** Profile of a plain string course. */
export const BAND: readonly Vec2[] = [[0, 0], [0.12, 0.05], [0.12, 0.25], [0, 0.32]];

/** Pointed (or round, when `rise` = w / 2) arch from the right foot over the crown to the left foot; feet at y = 0. */
export function archCurve(w: number, rise: number, n: number): Vec2[] {
  const r = w / 2;
  if (rise < r) {
    const rad = (r * r + rise * rise) / (2 * rise), a = Math.asin(r / rad);
    return Array.from({ length: n + 1 }, (_, i): Vec2 => {
      const t = Math.PI / 2 - a + (2 * a * i) / n;
      return [rad * Math.cos(t), rise - rad + rad * Math.sin(t)];
    });
  }
  const rad = (r * r + rise * rise) / (2 * r), top = Math.asin(Math.min(1, rise / rad)), half = Math.max(1, Math.round(n / 2));
  const right = Array.from({ length: half + 1 }, (_, i): Vec2 => {
    const t = (top * i) / half;
    return [i === half ? 0 : r - rad + rad * Math.cos(t), rad * Math.sin(t)];
  });
  return [...right, ...right.slice(0, -1).reverse().map(([x, y]): Vec2 => [-x, y])];
}

/** Corners of a regular polygon in x, z, counter-clockwise from above, with a flat side to the front. `r` = distance to the sides. */
export function polygonOutline(sides: number, r: number): Vec2[] {
  const R = r / Math.cos(Math.PI / sides);
  return Array.from({ length: sides }, (_, i): Vec2 => {
    const a = Math.PI / 2 + (TAU * (i - 0.5)) / sides;
    return [R * Math.cos(a), -R * Math.sin(a)];
  });
}

/** Corners of a rectangle in x, z, counter-clockwise from above. */
export function rectOutline(w: number, d: number): Vec2[] {
  return [[w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2], [-w / 2, d / 2]];
}

/** Moulding around an outline; simpler far away, nothing on the skyline. */
export function moulding(b: ModelBuilderApi, outline: readonly Vec2[], y: number, scale = 1, profile: readonly Vec2[] = CORNICE, closed = true): void {
  if (b.lod === 2) return;
  const p = b.lod === 1 ? (profile === CORNICE ? CORNICE_FAR : [profile[0]!, profile[2]!, profile[profile.length - 1]!]) : profile;
  b.sweep(p.map(([x, h]): Vec2 => [x * scale, h * scale]), outline.map(([x, z]): Vec3 => [x, y, z]), { closed });
}

/** One level of a `ringLoft`. */
export interface LoftRing { y: number; /** Radius for a direction; the angle runs counter-clockwise from +X seen from above. */ r: number | ((angle: number) => number) }

/** Skin between horizontal rings with a free radius: square-to-round bases, fluted shafts, lobed domes. */
export function ringLoft(b: ModelBuilderApi, sides: number, rings: readonly LoftRing[], opts: { smooth?: boolean; start?: number; cap?: boolean } = {}): void {
  const start = opts.start ?? Math.PI / 2 + Math.PI / sides;
  const pos: number[] = [], idx: number[] = [], uv: number[] = [];
  const at = (ring: LoftRing, k: number): [number, number, number] => {
    const a = start + (TAU * k) / sides, r = typeof ring.r === 'number' ? ring.r : ring.r(a);
    return [r * Math.cos(a), ring.y, -r * Math.sin(a)];
  };
  let v = 0;
  for (let i = 0; i < rings.length - 1; i++) {
    const [low, high] = [rings[i]!, rings[i + 1]!];
    const step = Math.max(0.01, Math.hypot(high.y - low.y, at(high, 0)[0] - at(low, 0)[0]));
    let u = 0;
    for (let k = 0; k < sides; k++) {
      const [A, B, C, D] = [at(low, k), at(low, k + 1), at(high, k + 1), at(high, k)];
      const w = Math.max(Math.hypot(B[0] - A[0], B[2] - A[2]), Math.hypot(C[0] - D[0], C[2] - D[2]));
      const n = pos.length / 3;
      pos.push(...A, ...B, ...C, ...D);
      uv.push(u, v, u + w, v, u + w, v + step, u, v + step);
      idx.push(n, n + 1, n + 2, n, n + 2, n + 3);
      u += w;
    }
    v += step;
  }
  b.mesh(pos, idx, { uvs: uv, smooth: opts.smooth ?? false });
  if (opts.cap) b.polygon(Array.from({ length: sides }, (_, k) => at(rings[rings.length - 1]!, k)));
}

/** Radius of a square (half side `h`) in a direction. */
export const squareRadius = (h: number) => (a: number): number => h / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));

/** Spherical cap as a `[radius, y]` profile: the visible part of a dome above its drum. */
export function capProfile(r: number, rise: number, n: number): Vec2[] {
  if (rise >= r) return Array.from({ length: n + 1 }, (_, i): Vec2 => [i === n ? 0 : r * Math.cos((Math.PI / 2) * (i / n)), rise * Math.sin((Math.PI / 2) * (i / n))]);
  const R = (r * r + rise * rise) / (2 * rise), a = Math.asin(r / R);
  return Array.from({ length: n + 1 }, (_, i): Vec2 => {
    const t = a * (1 - i / n);
    return [i === n ? 0 : R * Math.sin(t), rise - R + R * Math.cos(t)];
  });
}

/** Tiers and cells of a stalactite surface. */
export interface MuqarnasOptions {
  /** `[radius, y]` from bottom to top; one tier of cells between two entries. */
  rings: readonly Vec2[];
  /** Cells around the sweep. */
  cells: number;
  start?: number;
  sweep?: number;
  /** Cells look towards the axis (portal hoods, niches) instead of outwards (balconies, capitals). */
  inward?: boolean;
}

/** Tiers of stalactite cells: each cell is a hollow facet, alternate tiers are shifted by half a cell. */
export function muqarnas(b: ModelBuilderApi, o: MuqarnasOptions): void {
  const start = o.start ?? Math.PI / 2, sweep = o.sweep ?? TAU, full = Math.abs(sweep - TAU) < 1e-6;
  const p = (r: number, y: number, a: number): Vec3 => [r * Math.cos(a), y, -r * Math.sin(a)];
  const face = (...q: Vec3[]): void => void b.polygon(o.inward ? q.reverse() : q);
  for (let k = 0; k < o.rings.length - 1; k++) {
    const [r0, y0] = o.rings[k]!, [r1, y1] = o.rings[k + 1]!;
    const cells = b.lod === 0 ? o.cells : Math.max(full ? 6 : 3, Math.round(o.cells / 2));
    const shift = k % 2 && b.lod === 0 ? 0.5 : 0;
    const edges: number[] = [];
    for (let i = 0; i <= cells; i++) edges.push(i - shift);
    if (shift && !full) edges.push(cells);
    const lip = b.lod === 0 ? (y1 - y0) * 0.22 : 0;
    for (let i = 0; i < edges.length - 1; i++) {
      const e0 = Math.max(full ? -1 : 0, edges[i]!), e1 = full ? edges[i + 1]! : Math.min(cells, edges[i + 1]!);
      if (e1 - e0 < 1e-6) continue;
      const a0 = start + (sweep * e0) / cells, a1 = start + (sweep * e1) / cells, am = (a0 + a1) / 2;
      const [bl, br, tr, tl] = [p(r0, y0, a0), p(r0, y0, a1), p(r1, y1 - lip, a1), p(r1, y1 - lip, a0)];
      if (b.lod === 0) {
        // The hollow: its middle stays on the recessed radius.
        const deep = p(o.inward ? Math.max(r0, r1) : Math.min(r0, r1), y0 + (y1 - y0) * 0.5, am), crown = p((r0 + r1) / 2, y1 - lip, am);
        b.ao(0.62);
        if (r0 > 1e-3) face(bl, br, deep);
        b.ao(0.78);
        face(br, tr, deep);
        face(tl, bl, deep);
        b.ao(0.7);
        if (r1 > 1e-3) face(tr, crown, deep), face(crown, tl, deep);
        b.ao(1);
        if (r1 > 1e-3) face(tl, crown, tr, p(r1, y1, a1), p(r1, y1, a0));
      } else if (r1 > 1e-3) face(bl, br, tr, tl);
      else face(bl, br, tr);
    }
  }
  b.ao(1);
}
