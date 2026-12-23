import type { Vec3 } from '@contracts';
import { vec } from '../rig/skeleton.ts';

/** Smooth value at position `s` (0 .. keys - 1) of a table of rows; every column is interpolated by Catmull-Rom. */
export function sample(keys: ReadonlyArray<readonly number[]>, s: number): number[] {
  const n = keys.length - 1, x = Math.min(Math.max(s, 0), n), i = Math.min(Math.floor(x), n - 1), t = x - i;
  const [a, b, c, d] = [keys[Math.max(i - 1, 0)]!, keys[i]!, keys[i + 1]!, keys[Math.min(i + 2, n)]!];
  return b.map((_, k) => {
    const p = a[k]!, q = b[k]!, r = c[k]!, o = d[k]!;
    return q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - o + t * (3 * (q - r) + o - p)));
  });
}

const DEG = Math.PI / 180;

/** Body section at key position `s`: rows are [z, y, half width, half height up, half height down]. */
export function trunkPoint(keys: ReadonlyArray<readonly number[]>, s: number, angle: number, square = 1): Vec3 {
  const k = sample(keys, s), f = sample(keys, s + 0.25), b = sample(keys, s - 0.25);
  const t = vec.unit([0, f[1]! - b[1]!, f[0]! - b[0]!]);
  // Upwards inside the section; the trunk runs towards -Z.
  const up: Vec3 = [0, -t[2], t[1]];
  const sn = Math.sin(angle), cs = Math.cos(angle);
  const x = Math.sign(sn) * Math.abs(sn) ** square * Math.max(k[2]!, 0), h = Math.sign(cs) * Math.abs(cs) ** square * Math.max(cs > 0 ? k[3]! : k[4]!, 0);
  return [x, k[1]! + up[1] * h, k[0]! + up[2] * h];
}

/** Surface direction of the trunk, by differences. */
export function trunkNormal(keys: ReadonlyArray<readonly number[]>, s: number, angle: number): Vec3 {
  const a = vec.sub(trunkPoint(keys, s + 0.1, angle), trunkPoint(keys, s - 0.1, angle)), b = vec.sub(trunkPoint(keys, s, angle + 2 * DEG), trunkPoint(keys, s, angle - 2 * DEG));
  return vec.unit(vec.cross(b, a));
}

/** Point on a tube along `path` rows [x, y, z, r1, r2]; `axis` is the direction r1 points to. */
export function tubePoint(path: ReadonlyArray<readonly number[]>, s: number, angle: number, axis: Vec3): Vec3 {
  const k = sample(path, s), f = sample(path, s + 0.2), b = sample(path, s - 0.2);
  const t = vec.unit([f[0]! - b[0]!, f[1]! - b[1]!, f[2]! - b[2]!]);
  const d = vec.dot(axis, t), a1 = vec.unit([axis[0] - t[0] * d, axis[1] - t[1] * d, axis[2] - t[2] * d]), a2 = vec.cross(t, a1);
  const u = Math.cos(angle) * Math.max(k[3]!, 0), v = Math.sin(angle) * Math.max(k[4]!, 0);
  return [k[0]! + a1[0] * u + a2[0] * v, k[1]! + a1[1] * u + a2[1] * v, k[2]! + a1[2] * u + a2[2] * v];
}

/** Two bones for position `s` when bone i is centred at `centres[i]`: a linear hand-over from centre to centre. */
export function chainWeight(centres: readonly number[], bones: readonly number[], s: number): { b0: number; b1: number; w: number } {
  let i = 0;
  while (i < centres.length - 2 && s > centres[i + 1]!) i++;
  const t = Math.min(Math.max((s - centres[i]!) / (centres[i + 1]! - centres[i]!), 0), 1);
  return { b0: bones[i]!, b1: bones[i + 1]!, w: t * t * (3 - 2 * t) };
}
