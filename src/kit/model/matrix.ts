import type { Vec3 } from '@contracts';

/** Affine 3x4 matrix, column-major: x axis, y axis, z axis, translation. */
export type Mat = Float64Array;

export function identity(): Mat {
  return Float64Array.of(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0);
}

export function multiply(a: Mat, b: Mat): Mat {
  const o = new Float64Array(12);
  for (let c = 0; c < 4; c++) {
    const x = b[c * 3]!, y = b[c * 3 + 1]!, z = b[c * 3 + 2]!;
    for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r]! * x + a[3 + r]! * y + a[6 + r]! * z + (c === 3 ? a[9 + r]! : 0);
  }
  return o;
}

/** Translation * rotation (Euler XYZ, as in three.js) * scale. */
export function compose(p: Vec3, r: Vec3, s: Vec3): Mat {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(r[0]), Math.sin(r[0]), Math.cos(r[1]), Math.sin(r[1]), Math.cos(r[2]), Math.sin(r[2])];
  return Float64Array.of(
    cy * cz * s[0], (cx * sz + sx * sy * cz) * s[0], (sx * sz - cx * sy * cz) * s[0],
    -cy * sz * s[1], (cx * cz - sx * sy * sz) * s[1], (sx * cz + cx * sy * sz) * s[1],
    sy * s[2], -sx * cy * s[2], cx * cy * s[2],
    p[0], p[1], p[2],
  );
}

export function point(m: Mat, x: number, y: number, z: number): Vec3 {
  return [m[0]! * x + m[3]! * y + m[6]! * z + m[9]!, m[1]! * x + m[4]! * y + m[7]! * z + m[10]!, m[2]! * x + m[5]! * y + m[8]! * z + m[11]!];
}

export function determinant(m: Mat): number {
  return m[0]! * (m[4]! * m[8]! - m[5]! * m[7]!) - m[3]! * (m[1]! * m[8]! - m[2]! * m[7]!) + m[6]! * (m[1]! * m[5]! - m[2]! * m[4]!);
}

/** Cofactor matrix: transforms normals correctly under non-uniform scale and mirroring. */
export function normalMatrix(m: Mat): Float64Array {
  const s = determinant(m) < 0 ? -1 : 1;
  return Float64Array.of(
    s * (m[4]! * m[8]! - m[5]! * m[7]!), s * (m[5]! * m[6]! - m[3]! * m[8]!), s * (m[3]! * m[7]! - m[4]! * m[6]!),
    s * (m[2]! * m[7]! - m[1]! * m[8]!), s * (m[0]! * m[8]! - m[2]! * m[6]!), s * (m[1]! * m[6]! - m[0]! * m[7]!),
    s * (m[1]! * m[5]! - m[2]! * m[4]!), s * (m[2]! * m[3]! - m[0]! * m[5]!), s * (m[0]! * m[4]! - m[1]! * m[3]!),
  );
}

/** Splits a matrix without shear into position, Euler XYZ and scale. */
export function decompose(m: Mat): { position: Vec3; rotation: Vec3; scale: Vec3 } {
  let sx = Math.hypot(m[0]!, m[1]!, m[2]!);
  const sy = Math.hypot(m[3]!, m[4]!, m[5]!);
  const sz = Math.hypot(m[6]!, m[7]!, m[8]!);
  if (determinant(m) < 0) sx = -sx;
  const m13 = m[6]! / sz, m23 = m[7]! / sz, m33 = m[8]! / sz, m12 = m[3]! / sy, m11 = m[0]! / sx, m32 = m[5]! / sy, m22 = m[4]! / sy;
  const y = Math.asin(Math.max(-1, Math.min(1, m13)));
  const flat = Math.abs(m13) > 0.9999999;
  return {
    position: [m[9]!, m[10]!, m[11]!],
    rotation: flat ? [Math.atan2(m32, m22), y, 0] : [Math.atan2(-m23, m33), y, Math.atan2(-m12, m11)],
    scale: [sx, sy, sz],
  };
}

/** three.js layout: 16 numbers, column-major. */
export function toMatrix4(m: Mat): number[] {
  return [m[0]!, m[1]!, m[2]!, 0, m[3]!, m[4]!, m[5]!, 0, m[6]!, m[7]!, m[8]!, 0, m[9]!, m[10]!, m[11]!, 1];
}
