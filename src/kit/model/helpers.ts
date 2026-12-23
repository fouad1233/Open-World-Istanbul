/** Small vector, colour and collider helpers of the model builder. */
import type { ColliderShape, Vec3 } from '@contracts';
import { ModelError } from './errors.ts';
import { compose, decompose, multiply, point, type Mat } from './matrix.ts';

export function parseColor(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new ModelError(`colours are written "#rrggbb", got "${hex}"`);
  const s = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join('') : m[1]!;
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

export function dist(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

export function normalize(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

/** Normal of a possibly non-planar polygon; null when it has no area. */
export function newell(p: readonly Vec3[]): Vec3 | null {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!, b = p[(i + 1) % p.length]!;
    x += (a[1] - b[1]) * (a[2] + b[2]);
    y += (a[2] - b[2]) * (a[0] + b[0]);
    z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const l = Math.hypot(x, y, z);
  return l < 1e-10 ? null : [x / l, y / l, z / l];
}

export function rotate(m: Mat, d: Vec3): Vec3 {
  const o = point(m, 0, 0, 0), p = point(m, d[0], d[1], d[2]);
  return normalize([p[0] - o[0], p[1] - o[1], p[2] - o[2]]);
}

export function yawOf(m: Mat): number {
  // Where -Z of the frame points, seen from above.
  return Math.atan2(m[6]!, m[8]!);
}

export function moveCollider(c: ColliderShape, m: Mat): ColliderShape {
  if (c.shape === 'hull') return { shape: 'hull', points: movePoints(c.points, m) };
  if (c.shape === 'mesh') return { shape: 'mesh', positions: movePoints(c.positions, m), indices: c.indices };
  if (c.shape === 'heightfield') throw new ModelError('Terrain colliders cannot be part of a model');
  const { rotation, scale } = decompose(m);
  const s = scale.map(Math.abs) as [number, number, number];
  const center = point(m, ...c.center);
  if (c.shape === 'sphere') return { shape: 'sphere', center, radius: c.radius * Math.max(...s) };
  const own = 'rotation' in c && c.rotation ? decompose(multiply(compose([0, 0, 0], rotation, [1, 1, 1]), compose([0, 0, 0], c.rotation, [1, 1, 1]))).rotation : rotation;
  if (c.shape === 'cylinder') return { shape: 'cylinder', center, radius: c.radius * Math.max(s[0], s[2]), halfHeight: c.halfHeight * s[1], rotation: own };
  return { shape: 'box', center, halfExtents: [c.halfExtents[0] * s[0], c.halfExtents[1] * s[1], c.halfExtents[2] * s[2]], rotation: own };
}

export function movePoints(p: Float32Array, m: Mat): Float32Array {
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) out.set(point(m, p[i]!, p[i + 1]!, p[i + 2]!), i);
  return out;
}
