import type { ModelBuilderApi, Vec3 } from '@contracts';

/** Texture coordinates at and below minus this mark a thread; what is left over is its radius in metres. */
export const THREAD = 1000;
/** Radius in metres of the thread this `u` belongs to, 0 for everything else. */
export const threadRadius = (u: number): number => (u <= -THREAD ? -u - THREAD : 0);

/**
 * Round bar in the current material along `path`, for everything that is thinner than a pixel from the shore: cables, hangers, rails, masts.
 * Give the **true** radius at every level of detail. The `landmarks` module draws the thread as an even line as soon as the bar is
 * thinner than a pixel, and lets the bar itself shrink to nothing. At LOD 2 only the line is left: one triangle per piece carries it.
 */
export function thread(b: ModelBuilderApi, path: readonly Vec3[], radius: number, segments = 5): void {
  const sides = b.lod === 2 ? 1 : b.lod === 1 ? 3 : segments;
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  path.forEach((p, i) => {
    const a = path[Math.max(0, i - 1)]!, c = path[Math.min(path.length - 1, i + 1)]!;
    const d = unit([c[0] - a[0], c[1] - a[1], c[2] - a[2]]), u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u);
    for (let k = 0; k <= sides; k++) {
      const w = sides === 1 ? (k * Math.PI) / 2 : (k * Math.PI * 2) / sides, n = u.map((q, j) => q * Math.cos(w) + v[j]! * Math.sin(w));
      normals.push(...n);
      positions.push(...p.map((q, j) => q + n[j]! * radius));
      uvs.push(-THREAD - radius, 0);
    }
    if (i === 0) return;
    const row = sides + 1;
    for (let k = 0; k < sides; k++) {
      const q = i * row + k;
      indices.push(q - row, q - row + 1, q + 1);
      if (sides > 1) indices.push(q - row, q + 1, q);
    }
  });
  b.mesh(positions, indices, { uvs, normals });
}

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function unit(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
