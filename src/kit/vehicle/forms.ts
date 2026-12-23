/** Soft free-standing shapes: mirror housings, seats, tanks, fairings, exhausts. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { cross, normalize } from '../model/helpers.ts';
import { clamp } from './curve.ts';

/** One ring of a pod: position along the axis, centre, width, height and squareness (2 = ellipse, 4 = rounded box). */
export interface PodRing {
  at: number;
  x?: number;
  y?: number;
  w: number;
  h: number;
  n?: number;
}

export interface PodOptions {
  /** Direction the rings are stacked along. Default z; rings of an `x` pod lie in (z, y), of a `y` pod in (x, z). */
  axis?: 'x' | 'y' | 'z';
  segments?: number;
  /** Leaves the ends open. */
  open?: boolean;
  /** Open bowl seen from the inside. */
  bowl?: boolean;
}

/** Smooth skin over soft rings; a ring of zero size closes the end like the tip of an egg. */
export function pod(b: ModelBuilderApi, rings: readonly PodRing[], opts: PodOptions = {}): void {
  const axis = opts.axis ?? 'z';
  const wanted = opts.segments ?? 14;
  const m = b.lod === 0 ? wanted : b.lod === 1 ? Math.max(6, wanted >> 1) : 5;
  const list = b.lod === 2 ? rings.filter((_, i) => i === 0 || i === rings.length - 1 || i % 2 === 1) : rings;
  const grid = list.map((r) => Array.from({ length: m }, (_, k): Vec3 => {
    const a = (Math.PI * 2 * k) / m, e = 2 / (r.n ?? 2.4);
    const c = Math.cos(a), s = Math.sin(a);
    const p = (r.x ?? 0) + (Math.sign(c) * Math.abs(c) ** e * r.w) / 2, q = (r.y ?? 0) + (Math.sign(s) * Math.abs(s) ** e * r.h) / 2;
    return axis === 'z' ? [p, q, r.at] : axis === 'x' ? [r.at, q, p] : [p, r.at, q];
  }));
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const flip = (opts.bowl ? -1 : 1) * (axis === 'z' ? 1 : -1) * Math.sign(list[list.length - 1]!.at - list[0]!.at || 1);
  grid.forEach((ring, i) => ring.forEach((p, k) => {
    const a = grid[Math.max(0, i - 1)]![k]!, c = grid[Math.min(grid.length - 1, i + 1)]![k]!;
    const d = ring[(k + 1) % m]!, e = ring[(k + m - 1) % m]!;
    let n = cross([d[0] - e[0], d[1] - e[1], d[2] - e[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    if (Math.hypot(...n) < 1e-10) n = axis === 'z' ? [0, 0, i === 0 ? -1 : 1] : axis === 'x' ? [i === 0 ? -1 : 1, 0, 0] : [0, i === 0 ? -1 : 1, 0];
    else if (flip < 0) n = [-n[0], -n[1], -n[2]];
    pos.push(...p);
    nor.push(...normalize(n));
  }));
  const face = (x: number, y: number, z: number): void => void (flip > 0 ? idx.push(x, y, z) : idx.push(x, z, y));
  for (let i = 0; i < grid.length - 1; i++) {
    for (let k = 0; k < m; k++) {
      const [p, q, r, s] = [i * m + k, i * m + ((k + 1) % m), (i + 1) * m + ((k + 1) % m), (i + 1) * m + k];
      face(p, q, r);
      face(p, r, s);
    }
  }
  b.mesh(pos, idx, { normals: nor });
  if (opts.open || opts.bowl || b.lod === 2) return;
  for (const i of [0, grid.length - 1]) {
    if (list[i]!.w < 1e-3 || list[i]!.h < 1e-3) continue;
    b.polygon((i === 0) === flip > 0 ? [...grid[i]!].reverse() : grid[i]!);
  }
}

/** Upholstered block with rounded edges: cushion, headrest, backrest. Stands on y = 0, centred. */
export function cushion(b: ModelBuilderApi, w: number, h: number, d: number, soft = 0.03): void {
  const r = Math.min(soft, w / 3, h / 3, d / 3);
  const inner = (at: number, k: number): PodRing => ({ at, w: w - 2 * r * k, h: d - 2 * r * k, n: 6 });
  pod(b, [inner(0, 1), inner(r * 0.7, 0.12), inner(h - r * 0.7, 0.12), inner(h, 1)], { axis: 'y', segments: 8 });
}

/** Shape drawn in the side view (z, y) and given a width: plates, fairings, dashboards. Bevelled edges soften it. */
export function slab(b: ModelBuilderApi, outline: readonly Vec2[], width: number, bevel = 0): void {
  // Extrude along +Y, then turn the extrusion axis to +X.
  const w = b.detail ? clamp(bevel, 0, width / 2) : 0;
  b.at({ x: -width / 2, rz: -Math.PI / 2 }, (c) => c.extrude(outline.map(([z, y]): Vec2 => [-y, z]), width, { bevel: w }));
}

/** Sets a material written with its tint: `metal-painted#1d3f8f`. */
export function ink(b: ModelBuilderApi, material: string): ModelBuilderApi {
  const [id, tint] = material.split('#') as [string, string?];
  return b.mat(id, tint && `#${tint}`);
}
