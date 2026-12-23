/** Quaternion and vector arithmetic on flat arrays with offsets: no objects, no allocations. Quaternions are x, y, z, w. */

export type Floats = Float32Array | Float64Array;

export const DEG = Math.PI / 180;

/** o = a * b (b happens first). `o` may be one of the inputs. */
export function qMul(o: Floats, oi: number, a: Floats, ai: number, b: Floats, bi: number): void {
  const ax = a[ai]!, ay = a[ai + 1]!, az = a[ai + 2]!, aw = a[ai + 3]!;
  const bx = b[bi]!, by = b[bi + 1]!, bz = b[bi + 2]!, bw = b[bi + 3]!;
  o[oi] = aw * bx + ax * bw + ay * bz - az * by;
  o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw;
  o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

/** o = inverse(a) * b: the local rotation of `b` seen from its parent `a`. */
export function qLocal(o: Floats, oi: number, a: Floats, ai: number, b: Floats, bi: number): void {
  const ax = -a[ai]!, ay = -a[ai + 1]!, az = -a[ai + 2]!, aw = a[ai + 3]!;
  const bx = b[bi]!, by = b[bi + 1]!, bz = b[bi + 2]!, bw = b[bi + 3]!;
  o[oi] = aw * bx + ax * bw + ay * bz - az * by;
  o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx;
  o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw;
  o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}

export function qSet(o: Floats, oi: number, x: number, y: number, z: number, w: number): void {
  o[oi] = x;
  o[oi + 1] = y;
  o[oi + 2] = z;
  o[oi + 3] = w;
}

/** Rotation about X, then Z, then Y seen from the outside: R = Rx(x) * Rz(z) * Ry(y). The order of limbs. */
export function qLimb(o: Floats, oi: number, x: number, z: number, y: number): void {
  const cx = Math.cos(x / 2), sx = Math.sin(x / 2), cz = Math.cos(z / 2), sz = Math.sin(z / 2), cy = Math.cos(y / 2), sy = Math.sin(y / 2);
  // Rx * Rz
  const ax = sx * cz, ay = -sx * sz, az = cx * sz, aw = cx * cz;
  o[oi] = ax * cy - az * sy;
  o[oi + 1] = aw * sy + ay * cy;
  o[oi + 2] = az * cy + ax * sy;
  o[oi + 3] = aw * cy - ay * sy;
}

/** R = Ry(y) * Rx(x) * Rz(z). The order of trunk and head: turn, then bend, then tilt. */
export function qTrunk(o: Floats, oi: number, y: number, x: number, z: number): void {
  const cx = Math.cos(x / 2), sx = Math.sin(x / 2), cz = Math.cos(z / 2), sz = Math.sin(z / 2), cy = Math.cos(y / 2), sy = Math.sin(y / 2);
  o[oi] = cy * sx * cz + sy * cx * sz;
  o[oi + 1] = sy * cx * cz - cy * sx * sz;
  o[oi + 2] = cy * cx * sz - sy * sx * cz;
  o[oi + 3] = cy * cx * cz + sy * sx * sz;
}

/** Angles of `qLimb`, in radians: out = [x, z, y]. */
export function limbAngles(out: Floats, q: Floats, qi: number): void {
  const x = q[qi]!, y = q[qi + 1]!, z = q[qi + 2]!, w = q[qi + 3]!;
  const m00 = 1 - 2 * (y * y + z * z), m01 = 2 * (x * y - z * w), m02 = 2 * (x * z + y * w);
  const m11 = 1 - 2 * (x * x + z * z), m21 = 2 * (y * z + x * w);
  out[0] = Math.atan2(m21, m11);
  out[1] = Math.asin(Math.max(-1, Math.min(1, -m01)));
  out[2] = Math.atan2(m02, m00);
}

/** Angles of `qTrunk`, in radians: out = [y, x, z]. */
export function trunkAngles(out: Floats, q: Floats, qi: number): void {
  const x = q[qi]!, y = q[qi + 1]!, z = q[qi + 2]!, w = q[qi + 3]!;
  out[0] = Math.atan2(2 * (x * z + y * w), 1 - 2 * (x * x + y * y));
  out[1] = Math.asin(Math.max(-1, Math.min(1, 2 * (x * w - y * z))));
  out[2] = Math.atan2(2 * (x * y + z * w), 1 - 2 * (x * x + z * z));
}

/** o = q * v (rotated vector). `o` may be `v`. */
export function qRotate(o: Floats, oi: number, q: Floats, qi: number, x: number, y: number, z: number): void {
  const qx = q[qi]!, qy = q[qi + 1]!, qz = q[qi + 2]!, qw = q[qi + 3]!;
  const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  o[oi] = x + qw * tx + qy * tz - qz * ty;
  o[oi + 1] = y + qw * ty + qz * tx - qx * tz;
  o[oi + 2] = z + qw * tz + qx * ty - qy * tx;
}

/** Rotation whose Y axis is (yx, yy, yz) and whose Z axis lies as close as possible to (zx, zy, zz). */
export function qFromYZ(o: Floats, oi: number, yx: number, yy: number, yz: number, zx: number, zy: number, zz: number): void {
  let l = 1 / Math.hypot(yx, yy, yz);
  yx *= l; yy *= l; yz *= l;
  let xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx;
  l = Math.hypot(xx, xy, xz);
  if (l < 1e-9) {
    // The hint is parallel to Y: any perpendicular will do.
    if (Math.abs(yx) < 0.9) { xx = 1 - yx * yx; xy = -yx * yy; xz = -yx * yz; }
    else { xx = -yy * yx; xy = 1 - yy * yy; xz = -yy * yz; }
    l = Math.hypot(xx, xy, xz);
  }
  xx /= l; xy /= l; xz /= l;
  qFromMatrix(o, oi, xx, yx, xy * yz - xz * yy, xy, yy, xz * yx - xx * yz, xz, yz, xx * yy - xy * yx);
}

/** Row-major rotation matrix to quaternion. */
export function qFromMatrix(o: Floats, oi: number, a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number): void {
  const t = a + e + i;
  if (t > 0) {
    const s = 0.5 / Math.sqrt(t + 1);
    qSet(o, oi, (h - f) * s, (c - g) * s, (d - b) * s, 0.25 / s);
  } else if (a > e && a > i) {
    const s = 2 * Math.sqrt(1 + a - e - i);
    qSet(o, oi, 0.25 * s, (b + d) / s, (c + g) / s, (h - f) / s);
  } else if (e > i) {
    const s = 2 * Math.sqrt(1 + e - a - i);
    qSet(o, oi, (b + d) / s, 0.25 * s, (f + h) / s, (c - g) / s);
  } else {
    const s = 2 * Math.sqrt(1 + i - a - e);
    qSet(o, oi, (c + g) / s, (f + h) / s, 0.25 * s, (d - b) / s);
  }
}

/** Shortest-way slerp; `o` may be one of the inputs. */
export function qSlerp(o: Floats, oi: number, a: Floats, ai: number, b: Floats, bi: number, t: number): void {
  const ax = a[ai]!, ay = a[ai + 1]!, az = a[ai + 2]!, aw = a[ai + 3]!;
  const bx = b[bi]!, by = b[bi + 1]!, bz = b[bi + 2]!, bw = b[bi + 3]!;
  let dot = ax * bx + ay * by + az * bz + aw * bw;
  const sign = dot < 0 ? -1 : 1;
  dot *= sign;
  let u = 1 - t, v = t;
  if (dot < 0.9995) {
    const angle = Math.acos(dot), s = 1 / Math.sin(angle);
    u = Math.sin(u * angle) * s;
    v = Math.sin(v * angle) * s;
  }
  v *= sign;
  const x = ax * u + bx * v, y = ay * u + by * v, z = az * u + bz * v, w = aw * u + bw * v;
  const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  qSet(o, oi, x * l, y * l, z * l, w * l);
}

/** Rotation about a unit axis. */
export function qAxis(o: Floats, oi: number, x: number, y: number, z: number, angle: number): void {
  const s = Math.sin(angle / 2);
  qSet(o, oi, x * s, y * s, z * s, Math.cos(angle / 2));
}

/** Shortest rotation that brings direction a to direction b (unit vectors). */
export function qBetween(o: Floats, oi: number, ax: number, ay: number, az: number, bx: number, by: number, bz: number): void {
  const w = 1 + ax * bx + ay * by + az * bz;
  if (w < 1e-6) {
    // Opposite: half a turn about any perpendicular axis.
    if (Math.abs(ax) > Math.abs(az)) qSet(o, oi, -ay, ax, 0, 0);
    else qSet(o, oi, 0, -az, ay, 0);
    const l = 1 / Math.hypot(o[oi]!, o[oi + 1]!, o[oi + 2]!);
    qSet(o, oi, o[oi]! * l, o[oi + 1]! * l, o[oi + 2]! * l, 0);
    return;
  }
  const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
  const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w);
  qSet(o, oi, x * l, y * l, z * l, w * l);
}

/** Angle in radians between two rotations. */
export function qAngle(a: Floats, ai: number, b: Floats, bi: number): number {
  // atan2 of the relative rotation is exact for tiny angles, where acos of the dot product is not.
  const ax = -a[ai]!, ay = -a[ai + 1]!, az = -a[ai + 2]!, aw = a[ai + 3]!;
  const bx = b[bi]!, by = b[bi + 1]!, bz = b[bi + 2]!, bw = b[bi + 3]!;
  const x = aw * bx + ax * bw + ay * bz - az * by, y = aw * by - ax * bz + ay * bw + az * bx;
  const z = aw * bz + ax * by - ay * bx + az * bw, w = aw * bw - ax * bx - ay * by - az * bz;
  return 2 * Math.atan2(Math.hypot(x, y, z), Math.abs(w));
}
