import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';

export interface Ring {
  y: number;
  /** Centre. */
  x?: number;
  z?: number;
  /** Size across (x) and along (z). */
  w: number;
  d: number;
}

/** Column through cross-sections of different size and place: tower legs, pylons, piers. `chamfer` cuts the four edges. */
export function stack(b: ModelBuilderApi, rings: readonly Ring[], opts: { chamfer?: number; caps?: boolean } = {}): void {
  const c = b.lod === 2 ? 0 : (opts.chamfer ?? 0), n = c > 0 ? 8 : 4;
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  const outline = ({ w, d }: Ring): Vec2[] => {
    const x = w / 2, z = d / 2, k = Math.min(c, x * 0.95, z * 0.95);
    return n === 4 ? [[x, -z], [-x, -z], [-x, z], [x, z]] : [[x, -z + k], [x - k, -z], [-x + k, -z], [-x, -z + k], [-x, z - k], [-x + k, z], [x - k, z], [x, z - k]];
  };
  for (const r of rings) {
    let u = 0;
    const o = outline(r);
    for (let i = 0; i <= n; i++) {
      const [x, z] = o[i % n]!;
      if (i > 0) u += Math.hypot(x - o[i - 1]![0], z - o[i - 1]![1]);
      positions.push((r.x ?? 0) + x, r.y, (r.z ?? 0) + z);
      uvs.push(u, r.y);
    }
  }
  const row = n + 1;
  for (let k = 0; k + 1 < rings.length; k++) {
    for (let i = 0; i < n; i++) {
      const a = k * row + i;
      indices.push(a, a + 1, a + 1 + row, a, a + 1 + row, a + row);
    }
  }
  b.mesh(positions, indices, { uvs });
  if (opts.caps === false) return;
  const face = (r: Ring): Vec3[] => outline(r).map(([x, z]): Vec3 => [(r.x ?? 0) + x, r.y, (r.z ?? 0) + z]);
  b.polygon(face(rings[rings.length - 1]!));
  b.polygon(face(rings[0]!).reverse());
}

/** Straight bar with a rectangular section between two points: braces, truss members, stair strings. */
export function bar(b: ModelBuilderApi, from: Vec3, to: Vec3, w: number, h = w): void {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2], l = Math.hypot(dx, dy, dz);
  if (l < 1e-6) return;
  const flat = Math.hypot(dx, dz);
  b.at({ x: from[0], y: from[1], z: from[2], ry: flat < 1e-6 ? 0 : Math.atan2(dx, dz) }, () => {
    // Box along +Z of the turned frame, lifted by the slope.
    b.at({ rx: -Math.atan2(dy, flat) }, () => b.box(w, h, l, { y: -h / 2, z: l / 2 }));
  });
}

/** Closed rectangle for `Deck.sweep`, from the lower left to the upper right corner. */
export const slab = (x0: number, y0: number, x1: number, y1: number): Vec2[] => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** The same profile on the other side of the road, still counter-clockwise. */
export const mirrored = (profile: readonly Vec2[]): Vec2[] => profile.map(([x, y]): Vec2 => [-x, y]).reverse();

/** Rows of triangles between two edges with equal numbers of points; the face looks to the left of `a` when `b` lies above. */
export function ribbon(b: ModelBuilderApi, lower: readonly Vec3[], upper: readonly Vec3[]): void {
  for (let i = 0; i + 1 < lower.length; i++) b.quad(lower[i]!, lower[i + 1]!, upper[i + 1]!, upper[i]!);
}

/** Point between two others; `t` = 0..1. */
export const between = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
