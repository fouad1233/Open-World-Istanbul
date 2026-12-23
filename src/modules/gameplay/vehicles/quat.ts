/** Turning without three.js: this part also runs in tests and in the physics step, where nothing may be allocated. */
import type { Point3, Vec3 } from '@contracts';

export interface Quat { x: number; y: number; z: number; w: number }

/** Heading, then nose up, then right side down. */
export function setTurn(q: Quat, yaw: number, pitch = 0, roll = 0): Quat {
  const [cy, sy, cx, sx, cz, sz] = [Math.cos(yaw / 2), Math.sin(yaw / 2), Math.cos(pitch / 2), Math.sin(pitch / 2), Math.cos(-roll / 2), Math.sin(-roll / 2)];
  q.x = cy * sx * cz + sy * cx * sz;
  q.y = sy * cx * cz - cy * sx * sz;
  q.z = cy * cx * sz - sy * sx * cz;
  q.w = cy * cx * cz + sy * sx * sz;
  return q;
}

export const yawOf = (q: Quat): number => Math.atan2(2 * (q.x * q.z + q.w * q.y), 1 - 2 * (q.x * q.x + q.y * q.y));

/** The angles `setTurn` takes. */
export const pitchOf = (q: Quat): number => Math.asin(Math.max(-1, Math.min(1, 2 * (q.w * q.x - q.y * q.z))));
export const rollOf = (q: Quat): number => -Math.atan2(2 * (q.x * q.y + q.w * q.z), 1 - 2 * (q.x * q.x + q.z * q.z));

/** y of the up axis: 1 = on its wheels, -1 = on its roof. */
export const upright = (q: Quat): number => 1 - 2 * (q.x * q.x + q.z * q.z);

/** Between two turns that are close together. */
export function mixTurn(a: Quat, b: Quat, t: number, out: Quat): Quat {
  const s = a.x * b.x + a.y * b.y + a.z * b.z + a.w * b.w < 0 ? -t : t, r = 1 - t;
  const [x, y, z, w] = [a.x * r + b.x * s, a.y * r + b.y * s, a.z * r + b.z * s, a.w * r + b.w * s], l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  out.x = x * l;
  out.y = y * l;
  out.z = z * l;
  out.w = w * l;
  return out;
}

/** Direction from the model into the world. */
export function turn(q: Quat, x: number, y: number, z: number, out: Point3): Point3 {
  const tx = 2 * (q.y * z - q.z * y), ty = 2 * (q.z * x - q.x * z), tz = 2 * (q.x * y - q.y * x);
  out.x = x + q.w * tx + q.y * tz - q.z * ty;
  out.y = y + q.w * ty + q.z * tx - q.x * tz;
  out.z = z + q.w * tz + q.x * ty - q.y * tx;
  return out;
}

/** Direction from the world into the model. */
export function unturn(q: Quat, x: number, y: number, z: number, out: Point3): Point3 {
  INVERSE.x = -q.x;
  INVERSE.y = -q.y;
  INVERSE.z = -q.z;
  INVERSE.w = q.w;
  return turn(INVERSE, x, y, z, out);
}
const INVERSE: Quat = { x: 0, y: 0, z: 0, w: 1 };

/** Turn that lays the model on a slope with this normal, looking along `yaw`. */
export function layOn(q: Quat, yaw: number, n: Vec3): Quat {
  const [s, c] = [Math.sin(yaw), Math.cos(yaw)];
  // Slope along the nose (-s, -c) and to the right (c, -s).
  const pitch = Math.atan2(s * n[0] + c * n[2], n[1]), roll = Math.atan2(c * n[0] - s * n[2], Math.hypot(n[1], s * n[0] + c * n[2]));
  return setTurn(q, yaw, pitch, roll);
}
