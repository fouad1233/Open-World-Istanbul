import type { ModelBuilderApi, Rng, Vec3 } from '@contracts';
import { dice } from './palette.ts';

/** Loose cloud of leaves: single folded leaves around a dark core. `size` is its extent in x, y, z; the middle is at the origin. */
export function foliage(b: ModelBuilderApi, o: { size: Vec3; count?: number; leaf?: number; colors?: readonly string[]; seed?: number }): void {
  leavesOn(b, o.size, o.count ?? 60, o.leaf ?? 0.12, o.colors ?? ['#4f7334', '#6a8d43', '#5d7d3a'], dice(b, o.seed));
}

/** `foliage` with a running random source. */
export function leavesOn(b: ModelBuilderApi, [sx, sy, sz]: Vec3, count: number, leaf: number, colors: readonly string[], rng: Rng): void {
  if (b.lod === 2) return;
  const n = b.lod === 0 ? count : Math.ceil(count / 6), l = b.lod === 0 ? leaf : leaf * 2.6;
  for (let i = 0; i < n; i++) {
    const [u, v, k] = [rng.range(-1, 1), rng.range(-1, 1), rng.range(-1, 1)];
    const f = 0.5 / Math.max(1, Math.hypot(u, v, k) * 0.8);
    b.mat('leaves', rng.pick(colors)).ao(0.65 + 0.35 * Math.abs(v));
    b.at({ x: u * f * sx, y: v * f * sy, z: k * f * sz, ry: rng.range(-1.2, 1.2), rx: rng.range(-0.6, 0.9), rz: rng.range(-0.8, 0.8) }, () => {
      b.quad([0, -l * 0.6, 0], [-l * 0.42, 0, l * 0.12], [0, l * 0.6, 0], [l * 0.42, 0, l * 0.12]);
    });
  }
  b.ao(1);
}
