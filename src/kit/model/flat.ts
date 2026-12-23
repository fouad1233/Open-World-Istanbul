/** Flat faces and raw triangles. */
import type { Vec2, Vec3 } from '@contracts';
import { ModelError } from './errors.ts';
import { crossingEdges, triangulate } from './geometry2d.ts';
import { cross, dot, newell, normalize } from './helpers.ts';
import { CREASE_COS, FLAT, type Pen } from './pen.ts';

/** Counter-clockwise seen from the front. */
export function quad(p: Pen, a: Vec3, b: Vec3, c: Vec3, d: Vec3): void {
  quadOf(p, a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
}

/** `quad` in plain numbers: boxes are drawn by the ten thousand, so they do without corner arrays. */
export function quadOf(p: Pen, ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number, dx: number, dy: number, dz: number): void {
  // Newell's normal, which also suits a quad that is not quite flat.
  const nx = (ay - by) * (az + bz) + (by - cy) * (bz + cz) + (cy - dy) * (cz + dz) + (dy - ay) * (dz + az);
  const ny = (az - bz) * (ax + bx) + (bz - cz) * (bx + cx) + (cz - dz) * (cx + dx) + (dz - az) * (dx + ax);
  const nz = (ax - bx) * (ay + by) + (bx - cx) * (by + cy) + (cx - dx) * (cy + dy) + (dx - ax) * (dy + ay);
  const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
  if (l < 1e-10) return;
  if (!Number.isFinite(l)) throw new ModelError('a corner is not a finite number');
  const ab = Math.sqrt((ax - bx) ** 2 + (ay - by) ** 2 + (az - bz) ** 2), cd = Math.sqrt((dx - cx) ** 2 + (dy - cy) ** 2 + (dz - cz) ** 2);
  const w = Math.max(ab, cd), h = Math.max(Math.sqrt((ax - dx) ** 2 + (ay - dy) ** 2 + (az - dz) ** 2), Math.sqrt((bx - cx) ** 2 + (by - cy) ** 2 + (bz - cz) ** 2));
  const A = p.vertex(ax, ay, az, nx / l, ny / l, nz / l, 0, 0), B = p.vertex(bx, by, bz, nx / l, ny / l, nz / l, w, 0);
  const C = p.vertex(cx, cy, cz, nx / l, ny / l, nz / l, w, h), D = p.vertex(dx, dy, dz, nx / l, ny / l, nz / l, 0, h);
  if (ab > 1e-9) p.triangle(A, B, C);
  if (cd > 1e-9) p.triangle(A, C, D);
}

export function tri(p: Pen, a: Vec3, b: Vec3, c: Vec3): void {
  polygon(p, [a, b, c]);
}

export function polygon(p: Pen, points: readonly Vec3[]): void {
  const n = newell(points);
  if (!n) return;
  const u = normalize(Math.abs(n[1]) > 0.9 ? cross([0, 0, 1], n) : cross([0, 1, 0], n));
  const v = cross(n, u);
  const flat = points.map((q): Vec2 => [dot(q, u), dot(q, v)]);
  const ids = points.map((q, i) => p.vertex(q[0], q[1], q[2], n[0], n[1], n[2], flat[i]![0], flat[i]![1]));
  if (points.length === 3) {
    p.triangle(ids[0]!, ids[1]!, ids[2]!);
    return;
  }
  const bad = crossingEdges(flat);
  if (bad) p.doubt(`the outline crosses itself: ${bad}`);
  const tris = triangulate(flat);
  for (let i = 0; i < tris.length; i += 3) p.triangle(ids[tris[i]!]!, ids[tris[i + 1]!]!, ids[tris[i + 2]!]!);
}

export function mesh(p: Pen, positions: ArrayLike<number>, indices: ArrayLike<number>, opts: { normals?: ArrayLike<number>; uvs?: ArrayLike<number>; smooth?: boolean } = {}): void {
  const { normals: n, uvs } = opts;
  const count = positions.length / 3;
  for (let i = 0; i < indices.length; i++) if (!(indices[i]! >= 0 && indices[i]! < count)) throw new ModelError(`index ${indices[i]} at place ${i} points outside the ${count} vertices`);
  if (!n) {
    const s = p.soup.start();
    for (let i = 0; i < count; i++) {
      if (uvs) s.pointUv(positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!, uvs[i * 2]!, uvs[i * 2 + 1]!);
      else s.point(positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!);
    }
    for (let i = 0; i < indices.length; i += 3) s.tri(indices[i]!, indices[i + 1]!, indices[i + 2]!);
    p.facets(opts.smooth === false ? FLAT : CREASE_COS);
    return;
  }
  const base = Array.from({ length: count }, (_, i) => p.vertex(
    positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!, n[i * 3]!, n[i * 3 + 1]!, n[i * 3 + 2]!,
    uvs?.[i * 2] ?? positions[i * 3]!, uvs?.[i * 2 + 1] ?? positions[i * 3 + 1]!,
  ));
  for (let i = 0; i < indices.length; i += 3) p.triangle(base[indices[i]!]!, base[indices[i + 1]!]!, base[indices[i + 2]!]!);
}
