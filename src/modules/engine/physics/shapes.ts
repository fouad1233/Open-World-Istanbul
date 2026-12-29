import RAPIER from '@dimforge/rapier3d-compat';
import type { ColliderShape, Point3, Vec3 } from '@contracts';

interface Quat { x: number; y: number; z: number; w: number }

const ZERO: Vec3 = [0, 0, 0];

/** Euler XYZ, as in three.js. */
export function eulerToQuat([x, y, z]: Vec3): Quat {
  const c1 = Math.cos(x / 2), s1 = Math.sin(x / 2), c2 = Math.cos(y / 2), s2 = Math.sin(y / 2), c3 = Math.cos(z / 2), s3 = Math.sin(z / 2);
  return { x: s1 * c2 * c3 + c1 * s2 * s3, y: c1 * s2 * c3 - s1 * c2 * s3, z: c1 * c2 * s3 + s1 * s2 * c3, w: c1 * c2 * c3 - s1 * s2 * s3 };
}

export function yawToQuat(yaw: number): Quat {
  return { x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) };
}

/** Rapier wants the grid column by column with rows along z; the contract stores it row by row from the north. */
function heightfieldDesc(cells: number, size: number, heights: Float32Array): RAPIER.ColliderDesc {
  const n = cells + 1;
  if (heights.length !== n * n) throw new Error(`Heightfield of ${cells} cells needs ${n * n} heights, got ${heights.length}`);
  const columns = new Float32Array(n * n);
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) columns[c * n + r] = heights[r * n + c]!;
  return RAPIER.ColliderDesc.heightfield(cells, cells, columns, { x: size, y: 1, z: size }).setTranslation(size / 2, 0, size / 2);
}

/** True when all points lie on one line (or in one spot): Rapier cannot build a hull from them and throws. */
function onOneLine(p: Float32Array): boolean {
  let far = 0, ax = 0, ay = 0, az = 0;
  for (let i = 3; i < p.length; i += 3) {
    const x = p[i]! - p[0]!, y = p[i + 1]! - p[1]!, z = p[i + 2]! - p[2]!, d = x * x + y * y + z * z;
    if (d > far) [far, ax, ay, az] = [d, x, y, z];
  }
  if (far < 1e-8) return true;
  for (let i = 3; i < p.length; i += 3) {
    const x = p[i]! - p[0]!, y = p[i + 1]! - p[1]!, z = p[i + 2]! - p[2]!;
    if (Math.hypot(ay * z - az * y, az * x - ax * z, ax * y - ay * x) > 1e-4 * far) return false;
  }
  return true;
}

function hullDesc(points: Float32Array): RAPIER.ColliderDesc | null {
  return onOneLine(points) ? boxAround(points) : RAPIER.ColliderDesc.convexHull(points);
}

/** Box around a point cloud: stands in for a hull without any width. */
function boxAround(points: Float32Array): RAPIER.ColliderDesc | null {
  if (points.length < 3) return null;
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  points.forEach((v, i) => {
    min[i % 3] = Math.min(min[i % 3]!, v);
    max[i % 3] = Math.max(max[i % 3]!, v);
  });
  const half = min.map((lo, i) => Math.max(0.01, (max[i]! - lo) / 2)), mid = min.map((lo, i) => (max[i]! + lo) / 2);
  return RAPIER.ColliderDesc.cuboid(half[0]!, half[1]!, half[2]!).setTranslation(mid[0]!, mid[1]!, mid[2]!);
}

/** A size that is not above zero makes Rapier stop with "unreachable", and everything else in the same list would be lost with it. */
const sized = (...sizes: readonly number[]): boolean => sizes.every((v) => v > 0);

/**
 * Collider description in the frame of the shape list. `solid` turns a triangle mesh into its convex hull:
 * a moving body needs volume for its weight, and hollow meshes let small things slip inside.
 */
export function shapeDesc(shape: ColliderShape, solid = false): RAPIER.ColliderDesc | null {
  switch (shape.shape) {
    case 'box': {
      const [hx, hy, hz] = shape.halfExtents;
      return RAPIER.ColliderDesc.cuboid(hx, hy, hz).setTranslation(...shape.center).setRotation(eulerToQuat(shape.rotation ?? ZERO));
    }
    case 'cylinder':
      if (!sized(shape.halfHeight, shape.radius)) return null;
      return RAPIER.ColliderDesc.cylinder(shape.halfHeight, shape.radius).setTranslation(...shape.center).setRotation(eulerToQuat(shape.rotation ?? ZERO));
    case 'sphere':
      if (!sized(shape.radius)) return null;
      return RAPIER.ColliderDesc.ball(shape.radius).setTranslation(...shape.center);
    case 'hull':
      return hullDesc(shape.points);
    case 'mesh':
      if (shape.indices.length < 3) return null;
      if (solid) return hullDesc(shape.positions);
      // Without the flag wheels and feet catch on the seams between coplanar triangles.
      return RAPIER.ColliderDesc.trimesh(shape.positions, shape.indices, RAPIER.TriMeshFlags.FIX_INTERNAL_EDGES);
    case 'heightfield':
      return heightfieldDesc(shape.cells, shape.size, shape.heights);
  }
}

/**
 * Static shapes as few colliders as possible. All convex pieces become one compound with its own search tree:
 * the world then sees one collider instead of thousands, and adding or removing a tile costs next to nothing.
 */
export function staticDescs(shapes: readonly ColliderShape[], position: Vec3, yaw: number): RAPIER.ColliderDesc[] {
  const out: RAPIER.ColliderDesc[] = [];
  const convex: RAPIER.ColliderDesc[] = [];
  for (const shape of shapes) {
    const desc = shapeDesc(shape);
    if (desc) (shape.shape === 'mesh' || shape.shape === 'heightfield' ? out : convex).push(desc);
  }
  if (convex.length === 1) out.push(convex[0]!);
  else if (convex.length) out.push(RAPIER.ColliderDesc.compound(convex.map((d) => d.shape), convex.map((d) => d.translation), convex.map((d) => d.rotation)));
  const turn = yawToQuat(yaw), cos = Math.cos(yaw), sin = Math.sin(yaw);
  for (const desc of out) {
    const { x, y, z } = desc.translation as Point3;
    desc.setTranslation(position[0] + x * cos + z * sin, position[1] + y, position[2] - x * sin + z * cos);
    const q = desc.rotation as Quat;
    // turn * q for a turn about the y axis.
    desc.setRotation({ x: turn.w * q.x + turn.y * q.z, y: turn.w * q.y + turn.y * q.w, z: turn.w * q.z - turn.y * q.x, w: turn.w * q.w - turn.y * q.y });
  }
  return out;
}
