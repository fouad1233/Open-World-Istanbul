/** The two things every plant is made of: tapered wood and sprays of leaves. */
import type { ModelBuilderApi, Rng, Vec3 } from '@contracts';
import { material } from '../materials/table.ts';

export const add = (a: Vec3, b: Vec3, k = 1): Vec3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
/** Random direction, even over the sphere. */
export function anyDirection(rng: Rng): Vec3 {
  const y = rng.range(-1, 1), a = rng.range(0, Math.PI * 2), r = Math.sqrt(1 - y * y);
  return [Math.cos(a) * r, y, Math.sin(a) * r];
}

/** `#rrggbb` times `k`. */
export function shade(color: string, k: number): string {
  const n = parseInt(color.slice(1), 16);
  return `#${[n >> 16, (n >> 8) & 255, n & 255].map((c) => Math.round(Math.min(255, Math.max(0, c * k))).toString(16).padStart(2, '0')).join('')}`;
}

export interface Spray {
  /** One of the leaf materials. */
  mat: string;
  /** Where it grows from, and the unit vector to its tip. */
  at: Vec3;
  to: Vec3;
  /** Roughly the direction the leaves look at. */
  face: Vec3;
  length: number;
  width: number;
  /** Light comes as if the surface looked this way: the outside of the crown, not of the card. */
  normal: Vec3;
  tint: string;
  /** 0..1 light that reaches this place. */
  ao: number;
  /** How far the sides hang behind the middle, part of the width. Default 0.25. */
  fold?: number;
  /** How many twigs of the leaf picture it shows: more on a large spray, so its leaves stay about as small as those of the others. Default 1. */
  twigs?: 1 | 4 | 9;
}

/**
 * A twig full of leaves: one folded kite of two triangles. The leaf pictures hold eight twigs that stand like the squares of a turned
 * chessboard (`tools/textures/leaves.py`), and the kite is cut to one of them: its outline is made of leaves and it wastes few pixels.
 */
export function spray(b: ModelBuilderApi, rng: Rng, s: Spray): void {
  const side = unit(cross(s.to, s.face)), out = unit(cross(side, s.to)), n = unit(s.normal);
  const mid = add(s.at, s.to, s.length * rng.range(0.42, 0.56)), back = -s.width * (s.fold ?? 0.25);
  const right = add(add(mid, side, s.width / 2), out, back), left = add(add(mid, side, -s.width / 2), out, back), tip = add(s.at, s.to, s.length);
  const { metres } = material(s.mat), pick = Math.floor(rng.next() * 16), i = (pick & 1) / 2, j = ((pick >> 1) & 1) / 2, odd = pick & 4 ? 0.25 : 0;
  const twigs = s.twigs ?? 1, [u, v] = [(i + odd) * metres, (twigs === 4 ? j + 0.25 - odd : j + odd) * metres], h = 0.25 * Math.sqrt(twigs) * metres, w = pick & 8 ? h : -h;
  const uvs = [u, v - h, u + w, v, u, v + h, u - w, v];
  const nr = unit(add(n, side, 0.35)), nl = unit(add(n, side, -0.35)), nt = unit(add(n, s.to, 0.3));
  b.mat(s.mat, s.tint).ao(s.ao);
  b.mesh([...s.at, ...right, ...tip, ...left], [0, 1, 2, 0, 2, 3], { normals: [...n, ...nr, ...nt, ...nl], uvs });
}

/** Tapered, bent round wood through `path`. `flare` widens the foot like roots do. */
export function limb(b: ModelBuilderApi, path: readonly Vec3[], r0: number, r1: number, sides: number, o: { flare?: number; lumps?: number; ao?: number } = {}): void {
  const rings = path.length, positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  let along = 0, across: Vec3 = [1, 0, 0];
  for (let i = 0; i < rings; i++) {
    const p = path[i]!, dir = unit(add(path[Math.min(i + 1, rings - 1)]!, path[Math.max(i - 1, 0)]!, -1));
    if (i) along += Math.hypot(...add(p, path[i - 1]!, -1));
    // Parallel transport: the rings do not twist against each other.
    across = unit(add(across, dir, -(across[0] * dir[0] + across[1] * dir[1] + across[2] * dir[2])));
    const up = cross(dir, across), t = i / (rings - 1), r = (r0 + (r1 - r0) * t) * (i ? 1 : 1 + (o.flare ?? 0));
    for (let k = 0; k <= sides; k++) {
      const a = (k / sides) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), q = r * (1 + (o.lumps ?? 0) * Math.sin(a * 3 + i * 1.7) * (1 - t * 0.6));
      const n: Vec3 = [across[0] * c + up[0] * s, across[1] * c + up[1] * s, across[2] * c + up[2] * s];
      positions.push(...add(p, n, q));
      normals.push(...n);
      uvs.push((k / sides) * Math.max(1, Math.round(r0 * 6.28)), along);
      if (i && k < sides) {
        const d = i * (sides + 1) + k, e = d - sides - 1;
        indices.push(e, d, d + 1, e, d + 1, e + 1);
      }
    }
  }
  b.ao(o.ao ?? 0.85);
  b.mesh(positions, indices, { normals, uvs });
}

/** A gently bent line from `a` to `z`; `sag` > 0 lifts the middle, < 0 lets it hang. */
export function arc(a: Vec3, z: Vec3, steps: number, lift: number, wobble = 0, rng?: Rng): Vec3[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, w = i && i < steps && rng ? wobble : 0, h = Math.sin(Math.PI * t) * lift;
    return [a[0] + (z[0] - a[0]) * t + (w ? rng!.range(-w, w) : 0), a[1] + (z[1] - a[1]) * t + h, a[2] + (z[2] - a[2]) * t + (w ? rng!.range(-w, w) : 0)];
  });
}
