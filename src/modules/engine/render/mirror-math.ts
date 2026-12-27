import { Matrix4, Vector3, Vector4 } from 'three/webgpu';

/** How the card counts depth. Reversed: 1 at the near plane, 0 far away. */
export type DepthKind = 'reversed' | 'zero-to-one' | 'minus-one-to-one';

const mirrored = new Matrix4(), flip = new Matrix4().makeScale(-1, 1, 1), corner = new Vector4(), back = new Matrix4();

/**
 * Where the camera stands in the mirror. Mirrored in the plane and then once more from left to right: two mirrors make a turn, so front faces
 * stay front faces and the picture is read through its own matrix like any other. `plane`: unit normal and metres along it.
 */
export function mirrorCamera(camera: Matrix4, plane: Vector4, out: Matrix4): Matrix4 {
  const { x, y, z, w } = plane;
  mirrored.set(
    1 - 2 * x * x, -2 * x * y, -2 * x * z, 2 * w * x,
    -2 * x * y, 1 - 2 * y * y, -2 * y * z, 2 * w * y,
    -2 * x * z, -2 * y * z, 1 - 2 * z * z, 2 * w * z,
    0, 0, 0, 1,
  );
  return out.multiplyMatrices(mirrored, camera).multiply(flip);
}

/** The plane as the camera sees it: positive for points above it. */
export function planeInView(camera: Matrix4, plane: Vector4, out: Vector4): Vector4 {
  const e = camera.elements, { x, y, z, w } = plane;
  return out.set(e[0]! * x + e[1]! * y + e[2]! * z, e[4]! * x + e[5]! * y + e[6]! * z, e[8]! * x + e[9]! * y + e[10]! * z, e[12]! * x + e[13]! * y + e[14]! * z - w);
}

/**
 * Lays the near plane of a projection into `plane` (in view space), so that nothing below the water is drawn (Lengyel). Only the row of the
 * depth changes. The far plane tilts with it; it is put through the far corner that lies highest above the plane.
 */
export function layNearPlane(projection: Matrix4, plane: Vector4, kind: DepthKind): Matrix4 {
  const e = projection.elements;
  corner.set(Math.sign(plane.x), Math.sign(plane.y), kind === 'reversed' ? 0 : 1, 1).applyMatrix4(back.copy(projection).invert());
  const high = plane.dot(corner), w = e[3]! * corner.x + e[7]! * corner.y + e[11]! * corner.z + e[15]! * corner.w;
  const a = (kind === 'minus-one-to-one' ? 2 : 1) * w / high, row = [plane.x, plane.y, plane.z, plane.w];
  for (let i = 0; i < 4; i++) {
    const last = e[i * 4 + 3]!;
    e[i * 4 + 2] = kind === 'reversed' ? last - a * row[i]! : kind === 'zero-to-one' ? a * row[i]! : a * row[i]! - last;
  }
  return projection;
}

/** The plane through the ground in front of somebody: heights at a middle point, ahead of it and to its right, `reach` metres apart. */
export function planeThrough(x: number, z: number, aheadX: number, aheadZ: number, reach: number, middle: number, ahead: number, right: number, out: Vector4): Vector4 {
  const climb = (ahead - middle) / reach, tilt = (right - middle) / reach;
  // Right of the way ahead: a quarter turn, seen from above.
  const n = normal.set(-(climb * aheadX - tilt * aheadZ), 1, -(climb * aheadZ + tilt * aheadX)).normalize();
  return out.set(n.x, n.y, n.z, n.x * x + n.y * middle + n.z * z);
}
const normal = new Vector3();
