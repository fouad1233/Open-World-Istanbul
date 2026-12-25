import type { ColliderShape, Vec3 } from '@contracts';

/** Receives the corners of one triangle, counter-clockwise seen from outside. */
export type Take = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, cx: number, cy: number, cz: number) => void;

const BOX = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]] as const;
const ROUND = 12;

/** Every collision shape as triangles in the frame of the model. */
export function eachTriangle(shape: ColliderShape, take: Take): void {
  const tri = (a: Vec3, b: Vec3, c: Vec3): void => take(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  switch (shape.shape) {
    case 'box': {
      const [hx, hy, hz] = shape.halfExtents, put = turned(shape.center, shape.rotation);
      const p = Array.from({ length: 8 }, (_, i) => put(i & 1 ? hx : -hx, i & 2 ? hy : -hy, i & 4 ? hz : -hz));
      for (const [a, b, c, d] of BOX) {
        tri(p[a]!, p[b]!, p[c]!);
        tri(p[a]!, p[c]!, p[d]!);
      }
      return;
    }
    case 'cylinder':
      return drum(shape.radius, shape.halfHeight, turned(shape.center, shape.rotation), tri);
    case 'sphere':
      return drum(shape.radius, shape.radius, turned(shape.center), tri);
    case 'hull':
      return hull(shape.points, tri);
    case 'mesh': {
      const { positions: p, indices } = shape;
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i]! * 3, b = indices[i + 1]! * 3, c = indices[i + 2]! * 3;
        take(p[a]!, p[a + 1]!, p[a + 2]!, p[b]!, p[b + 1]!, p[b + 2]!, p[c]!, p[c + 1]!, p[c + 2]!);
      }
      return;
    }
    case 'heightfield': {
      const n = shape.cells + 1, d = shape.size / shape.cells, at = (r: number, c: number): Vec3 => [c * d, shape.heights[r * n + c]!, r * d];
      for (let r = 0; r < shape.cells; r++) for (let c = 0; c < shape.cells; c++) {
        tri(at(r, c), at(r + 1, c), at(r, c + 1));
        tri(at(r, c + 1), at(r + 1, c), at(r + 1, c + 1));
      }
    }
  }
}

/** Euler XYZ as in three.js, then the shift. */
function turned([x, y, z]: Vec3, [a, b, c]: Vec3 = [0, 0, 0]): (px: number, py: number, pz: number) => Vec3 {
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  return (px, py, pz) => [
    x + cb * cc * px - cb * sc * py + sb * pz,
    y + (ca * sc + sa * cc * sb) * px + (ca * cc - sa * sc * sb) * py - sa * cb * pz,
    z + (sa * sc - ca * cc * sb) * px + (sa * cc + ca * sc * sb) * py + ca * cb * pz,
  ];
}

function drum(radius: number, half: number, put: (x: number, y: number, z: number) => Vec3, tri: (a: Vec3, b: Vec3, c: Vec3) => void): void {
  const ring = (y: number): Vec3[] => Array.from({ length: ROUND }, (_, i) => put(Math.cos((i / ROUND) * 2 * Math.PI) * radius, y, Math.sin((i / ROUND) * 2 * Math.PI) * radius));
  const low = ring(-half), high = ring(half), bottom = put(0, -half, 0), top = put(0, half, 0);
  for (let i = 0; i < ROUND; i++) {
    const k = (i + 1) % ROUND;
    tri(top, high[k]!, high[i]!);
    tri(bottom, low[i]!, low[k]!);
    tri(low[i]!, high[i]!, high[k]!);
    tri(low[i]!, high[k]!, low[k]!);
  }
}

/** Every triangle that has all points on one side. Hulls of landmarks have a dozen points, so the simple way is fast enough. */
function hull(points: Float32Array, tri: (a: Vec3, b: Vec3, c: Vec3) => void): void {
  const p: Vec3[] = [];
  for (let i = 0; i < points.length; i += 3) p.push([points[i]!, points[i + 1]!, points[i + 2]!]);
  for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) for (let k = j + 1; k < p.length; k++) {
    const [a, b, c] = [p[i]!, p[j]!, p[k]!], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
    if (l < 1e-6) continue;
    let above = false, below = false;
    for (let m = 0; m < p.length && !(above && below); m++) {
      const d = ((p[m]![0] - a[0]) * nx + (p[m]![1] - a[1]) * ny + (p[m]![2] - a[2]) * nz) / l;
      if (d > 1e-3) above = true;
      else if (d < -1e-3) below = true;
    }
    if (above && below) continue;
    if (above) tri(a, c, b);
    else tri(a, b, c);
  }
}
