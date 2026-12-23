import type { ModelBuilderApi, Vec3 } from '@contracts';
import { clamp, directionToYaw, lerp } from '../../core/math/index.ts';

export const clamp01 = (x: number): number => clamp(x, 0, 1);
export const mirrored = (path: readonly Vec3[]): Vec3[] => path.map(([x, y, z]) => [-x, y, z] as const);

/** Points along a path at an even distance, ends included. */
export function spaced(path: readonly Vec3[], step: number): Array<{ at: Vec3; yaw: number }> {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i]![0], p[1] - path[i]![1], p[2] - path[i]![2]));
  const total = lengths.reduce((a, c) => a + c, 0);
  const n = Math.max(1, Math.round(total / step));
  const out: Array<{ at: Vec3; yaw: number }> = [];
  let i = 0, before = 0;
  for (let k = 0; k <= n; k++) {
    const s = (total * k) / n;
    while (i < lengths.length - 1 && before + lengths[i]! < s - 1e-9) before += lengths[i++]!;
    const a = path[i]!, c = path[i + 1]!, t = clamp01((s - before) / (lengths[i]! || 1));
    out.push({ at: [lerp(a[0], c[0], t), lerp(a[1], c[1], t), lerp(a[2], c[2], t)], yaw: directionToYaw(c[0] - a[0], c[2] - a[2]) });
  }
  return out;
}

/** Path with fewer points: colliders keep the corners but not every station of a curve. */
export function thinned(path: readonly Vec3[], step: number): Vec3[] {
  const out: Vec3[] = [];
  for (const [i, p] of path.entries()) {
    const last = out[out.length - 1], next = path[i + 1];
    if (!last || !next) {
      out.push(p);
      continue;
    }
    const [ax, az, bx, bz] = [p[0] - last[0], p[2] - last[2], next[0] - p[0], next[2] - p[2]];
    const turn = Math.abs(Math.atan2(ax * bz - az * bx, ax * bx + az * bz));
    if (Math.hypot(ax, az) >= step || turn > 0.25) out.push(p);
  }
  return out;
}

export interface Place { x: number; y?: number; z: number; ry?: number }

/** `fn` at every place, merged into the model: for a dozen light parts that are not worth a draw call of their own. */
export function each(b: ModelBuilderApi, places: readonly Place[], fn: (b: ModelBuilderApi) => void): void {
  for (const p of places) b.at(p, fn);
}
