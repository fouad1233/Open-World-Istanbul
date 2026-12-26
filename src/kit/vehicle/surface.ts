/** Skins, edges and frames on curved surfaces: everything a body panel needs, with exact normals. */
import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { signedArea } from '../model/geometry2d.ts';
import { cross, dot, normalize } from '../model/helpers.ts';
import { clamp, lerp, densify } from './curve.ts';
import { slice, type Region } from './region.ts';

/**
 * A curved surface over flat coordinates measured roughly in metres. Seen from outside `u` runs to the left when `v`
 * runs up, so the outward normal is dP/dv x dP/du.
 */
export interface Surface {
  at(u: number, v: number): Vec3;
  /** Extent of the coordinates; normals never look past it. */
  readonly range: { readonly u: Vec2; readonly v: Vec2 };
  /** Grid lines that follow the shape: closer where it bends, exactly on its creases. */
  lines(step: number): { u: readonly number[]; v: readonly number[] };
  readonly creases: { readonly u: readonly number[]; readonly v: readonly number[] };
}

const H = 1.5e-3;

/** Outward unit normal. `du`, `dv` (-1, 0, 1) look to one side only, for points on a crease. */
export function normalAt(s: Surface, u: number, v: number, du = 0, dv = 0): Vec3 {
  const [u0, u1] = window1(u, du, s.range.u), [v0, v1] = window1(v, dv, s.range.v);
  const a = s.at(u0, v), b = s.at(u1, v), c = s.at(u, v0), d = s.at(u, v1);
  return normalize(cross([d[0] - c[0], d[1] - c[1], d[2] - c[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]]));
}

function window1(x: number, dir: number, [lo, hi]: Vec2): Vec2 {
  const a = clamp(dir > 0 ? x : x - H, lo, hi), b = clamp(dir < 0 ? x : x + H, lo, hi);
  return b - a < H / 2 ? (x <= lo + H ? [lo, lo + H] : [hi - H, hi]) : [a, b];
}

export interface SkinOptions {
  /** Distance outwards along the normal; negative goes inwards. */
  offset?: number | ((u: number, v: number) => number);
  /** Shows the inner side: linings, door cards. */
  inside?: boolean;
  /** Grid size in metres. Default 0.1 near, coarser far away. */
  step?: number;
  /** Metres of texture per metre. */
  uv?: number;
}

/** Fills a region of a surface with triangles in the current material. */
export function skin(b: ModelBuilderApi, s: Surface, region: Region, opts: SkinOptions = {}): void {
  const grid = s.lines(gridStep(b, opts.step));
  const onU = new Set(s.creases.u), onV = new Set(s.creases.v);
  const pos: number[] = [], nor: number[] = [], uvs: number[] = [], idx: number[] = [];
  const seen = new Map<string, number>();
  const flip = opts.inside ? -1 : 1;
  slice(region, grid.u, grid.v, (pts, tris) => {
    let cu = 0, cv = 0;
    for (const p of pts) {
      cu += p[0] / pts.length;
      cv += p[1] / pts.length;
    }
    const ids = pts.map(([u, v]) => {
      const du = onU.has(u) ? Math.sign(cu - u) : 0, dv = onV.has(v) ? Math.sign(cv - v) : 0;
      const key = `${Math.round(u * 1e5)},${Math.round(v * 1e5)},${du},${dv}`;
      let id = seen.get(key);
      if (id === undefined) {
        const p = s.at(u, v), n = normalAt(s, u, v, du, dv);
        const o = typeof opts.offset === 'function' ? opts.offset(u, v) : (opts.offset ?? 0);
        id = pos.length / 3;
        pos.push(p[0] + n[0] * o, p[1] + n[1] * o, p[2] + n[2] * o);
        nor.push(n[0] * flip, n[1] * flip, n[2] * flip);
        const k = opts.uv ?? 1;
        const [ax, ay, az] = n.map(Math.abs) as [number, number, number];
        uvs.push(...(ay > ax && ay > az ? [p[0] * k, p[2] * k] : ax > az ? [p[2] * k, p[1] * k] : [p[0] * k, p[1] * k]));
        seen.set(key, id);
      }
      return id;
    });
    // (u, v) is left-handed seen from outside, so counter-clockwise there is clockwise here.
    for (let i = 0; i < tris.length; i += 3) {
      const [x, y, z] = [ids[tris[i]!]!, ids[tris[i + 1]!]!, ids[tris[i + 2]!]!];
      if (opts.inside) idx.push(x, y, z);
      else idx.push(x, z, y);
    }
  });
  if (idx.length) b.mesh(pos, idx, { normals: nor, uvs });
}

/** Grid size for the level of detail. */
export function gridStep(b: ModelBuilderApi, step?: number): number {
  return b.lod === 0 ? (step ?? 0.1) : b.lod === 1 ? Math.max(step ?? 0, 0.3) : Math.max(step ?? 0, 0.62);
}

export interface BeadOptions {
  closed?: boolean;
  /** An open line that is part of a loop: turned the same way as a closed one, so that `across` points into the loop. */
  partOfLoop?: boolean;
  /** Distance of the path from the surface. */
  offset?: number;
  /** Leaves out the segments for which this is true (two ends in surface coordinates). */
  skip?: (a: Vec2, b: Vec2) => boolean;
  /** Lit almost like the surface it lies on, whatever way its faces are turned. */
  facing?: boolean;
}

/**
 * Moves a small profile along a line on a surface. Profile points are `[across, up]`: across > 0 is the inside of a closed
 * line (left of travel seen from outside for an open one), up is away from the surface. Write the profile from outside
 * to inside and the faces look away from the surface.
 */
export function bead(b: ModelBuilderApi, s: Surface, path: readonly Vec2[], profile: readonly Vec2[], opts: BeadOptions = {}): void {
  const closed = opts.closed ?? true;
  // Counter-clockwise seen from outside means a negative area in the left-handed (u, v).
  const line = (closed || opts.partOfLoop) && signedArea(path) > 0 ? [...path].reverse() : [...path];
  const n = line.length;
  if (n < 2) return;
  const p = line.map(([u, v]) => s.at(u, v)), nor = line.map(([u, v]) => normalAt(s, u, v));
  const across = line.map((_, i): Vec3 => {
    const dir = (i0: number, i1: number): Vec3 => normalize([p[i1]![0] - p[i0]![0], p[i1]![1] - p[i0]![1], p[i1]![2] - p[i0]![2]]);
    const prev = closed ? (i + n - 1) % n : Math.max(0, i - 1), next = closed ? (i + 1) % n : Math.min(n - 1, i + 1);
    const t0 = prev === i ? dir(i, next) : dir(prev, i), t1 = next === i ? t0 : dir(i, next);
    const a = normalize(cross(nor[i]!, t0)), c = normalize(cross(nor[i]!, t1));
    const k = Math.max(0.35, 1 + dot(a, c));
    return [(a[0] + c[0]) / k, (a[1] + c[1]) / k, (a[2] + c[2]) / k];
  });
  const lift = opts.offset ?? 0;
  const point = (i: number, [x, y]: Vec2): Vec3 => {
    const [o, c, m] = [p[i]!, across[i]!, nor[i]!];
    return [o[0] + c[0] * x + m[0] * (y + lift), o[1] + c[1] * x + m[1] * (y + lift), o[2] + c[2] * x + m[2] * (y + lift)];
  };
  const pos: number[] = [], normals: number[] = [], idx: number[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n;
    if (opts.skip?.(line[i]!, line[j]!)) continue;
    for (let k = 0; k < profile.length - 1; k++) {
      const base = pos.length / 3;
      const q = [point(i, profile[k]!), point(j, profile[k]!), point(j, profile[k + 1]!), point(i, profile[k + 1]!)] as const;
      pos.push(...q[0], ...q[1], ...q[2], ...q[3]);
      if (opts.facing) {
        const to = (k: 1 | 2 | 3): Vec3 => [q[k][0] - q[0][0], q[k][1] - q[0][1], q[k][2] - q[0][2]], one = cross(to(1), to(2)), two = cross(to(2), to(3));
        const face = normalize([one[0] + two[0], one[1] + two[1], one[2] + two[2]]), halves = [one, two].map((f) => (Math.hypot(...f) > 1e-12 ? normalize(f) : face));
        for (const at of [i, j, j, i]) {
          // A share of the true direction, as much as it takes to keep the normal on the outer side of a steep face.
          const m = nor[at]!, share = Math.max(0.3, 0.1 - Math.min(...halves.map((f) => m[0] * f[0] + m[1] * f[1] + m[2] * f[2])));
          normals.push(...normalize([m[0] + face[0] * share, m[1] + face[1] * share, m[2] + face[2] * share]));
        }
      }
      idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  if (idx.length) b.mesh(pos, idx, opts.facing ? { normals } : {});
}

/** The turned-in edge of an opening: what gives sheet metal its thickness. `seal` adds the ledge a door closes against. */
export function holeEdge(b: ModelBuilderApi, s: Surface, loop: readonly Vec2[], depth: number, opts: BeadOptions & { seal?: number } = {}): void {
  if (!b.detail) return;
  const profile: Vec2[] = [[0, 0], [0, -depth]];
  if (opts.seal) profile.push([opts.seal, -depth]);
  bead(b, s, loop, profile, opts);
}

/** The turned-in edge of a loose panel: door, bonnet, boot lid. */
export function panelEdge(b: ModelBuilderApi, s: Surface, loop: readonly Vec2[], depth: number, opts: BeadOptions = {}): void {
  if (b.detail) bead(b, s, loop, [[0, -depth], [0, 0]], opts);
}

/** Distance of a loose panel from the edge of its opening. Rolled edges on both sides fill most of it; only 3 mm are deep. */
export const GAP = 0.0095;
/** Distance of two loose panels from the line between them. */
export const HALF_GAP = 0.0045;
const ROLL = 0.003;
/** Tint of the bottom of a gap. */
export const GROOVE = '#a6a6a6';

/**
 * Colours of a panel gap: rolled edge and bottom. A gap is thinner than a pixel from ten metres on, so it is a darker shade
 * of the paint instead of a black line, which would break up into dots. For the same reason its bottom lies only 3 mm deep and
 * all of it is lit like the panel: deep it would lie in shadow, and a steep edge mirrors the dark ground. The baked shade (`ao`)
 * tells the paint of the game that this is a gap: it makes it dark close up and lets it fade before it gets thinner than a pixel.
 */
const shades = (material: string): readonly [readonly [string, string?], readonly [string, string?]] => (/^paint/.test(material) ? [[material, '#dadada'], [material, GROOVE]] : [['black'], ['black']]);

/** Edge of an opening in the body beside a loose panel, with the slanted ledge (`seal` metres wide, down to `depth` below the skin) the panel closes against. */
export function gapEdge(b: ModelBuilderApi, s: Surface, loop: readonly Vec2[], depth: number, seal: number, material: string, opts: BeadOptions = {}): void {
  if (!b.detail) return;
  bead(b.mat(...shades(material)[1]).ao(0.85), s, loop, [[0, 0], [GAP - ROLL + 0.001, -0.0025], [seal, -depth]], { ...opts, facing: true });
}

/** Rolled edge of a loose panel. */
export function rolledEdge(b: ModelBuilderApi, s: Surface, loop: readonly Vec2[], depth: number, material: string, opts: BeadOptions = {}): void {
  if (!b.detail) return;
  const [roll, bottom] = shades(material);
  bead(b.mat(...bottom).ao(0.85), s, loop, [[-ROLL, -depth], [-ROLL, -0.002]], { ...opts, facing: true });
  bead(b.mat(...roll).ao(0.8), s, loop, [[-ROLL, -0.002], [0, 0]], { ...opts, facing: true });
}

/** Adds the points where an open line crosses a crease; a chord across it would dive under the skin. */
function atCreases(path: readonly Vec2[], creases: readonly number[]): Vec2[] {
  return path.flatMap((q, i): Vec2[] => {
    const before = path[i - 1];
    if (!before) return [q];
    const cuts = creases.map((v) => (v - before[1]) / (q[1] - before[1])).filter((t) => t > 0.02 && t < 0.98).sort((x, y) => x - y);
    return [...cuts.map((t): Vec2 => [lerp(before[0], q[0], t), lerp(before[1], q[1], t)]), q];
  });
}

/** Line between two fixed panels, drawn in darker shades of the paint; `material` is what the panels are made of. */
export function seam(b: ModelBuilderApi, s: Surface, path: readonly Vec2[], opts: BeadOptions & { width?: number; material?: string } = {}): void {
  if (!b.detail) return;
  const w = (opts.width ?? 0.009) / 2, line = atCreases(densify(path, 0.12, opts.closed ?? false), s.creases?.v ?? []), [soft, dark] = shades(opts.material ?? 'paint');
  b.at({}, (c) => {
    bead(c.mat(...soft).ao(0.8), s, line, [[-w, 0], [0, 0]], { closed: false, offset: 0.003, facing: true, ...opts });
    bead(c.mat(...dark).ao(0.85), s, line, [[0, 0], [w, 0]], { closed: false, offset: 0.003, facing: true, ...opts });
  });
}

/** Local frame on a surface: -Z looks outwards, +Y up along the surface. For handles, lamps, badges and mirrors. */
export function onSurface(b: ModelBuilderApi, s: Surface, u: number, v: number, fn: (b: ModelBuilderApi) => void, lift = 0): void {
  const p = s.at(u, v), n = normalAt(s, u, v);
  b.at(frame([p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift], n), fn);
}

/** Frame at a point with -Z along `out` and +Y as close to `up` as possible. */
export function frame(at: Vec3, out: Vec3, up: Vec3 = [0, 1, 0]): { x: number; y: number; z: number; rx: number; ry: number; rz: number } {
  const z = normalize([-out[0], -out[1], -out[2]]);
  const ref: Vec3 = Math.abs(dot(z, up)) > 0.98 ? [0, 0, z[1] > 0 ? 1 : -1] : up;
  const x = normalize(cross(ref, z)), y = cross(z, x);
  // Euler XYZ of the matrix with columns x, y, z.
  const ry = Math.asin(clamp(z[0], -1, 1));
  const flat = Math.abs(z[0]) > 0.999999;
  return { x: at[0], y: at[1], z: at[2], rx: flat ? Math.atan2(y[2], y[1]) : Math.atan2(-z[1], z[2]), ry, rz: flat ? 0 : Math.atan2(-y[0], x[0]) };
}

/** Moves a loop in surface coordinates inwards (d > 0) or outwards. */
export function insetLoop(loop: readonly Vec2[], d: number): Vec2[] {
  const n = loop.length;
  const s = signedArea(loop) > 0 ? 1 : -1;
  return loop.map((q, i) => {
    const a = loop[(i + n - 1) % n]!, c = loop[(i + 1) % n]!;
    const l1 = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, l2 = Math.hypot(c[0] - q[0], c[1] - q[1]) || 1;
    const x: Vec2 = [(-(q[1] - a[1]) / l1) * s, ((q[0] - a[0]) / l1) * s], y: Vec2 = [(-(c[1] - q[1]) / l2) * s, ((c[0] - q[0]) / l2) * s];
    const k = d / Math.max(0.4, 1 + x[0] * y[0] + x[1] * y[1]);
    return [q[0] + (x[0] + y[0]) * k, q[1] + (x[1] + y[1]) * k] as Vec2;
  });
}

/** How far a flat rectangle of `w` × `h` metres has to stand off a bulging surface so that nothing of it sinks in. */
export function clearance(s: Surface, u: number, v: number, w: number, h: number): number {
  const p = s.at(u, v), n = normalAt(s, u, v);
  let lift = 0;
  for (const a of [-0.5, -0.25, 0, 0.25, 0.5]) for (const c of [-0.5, -0.2, 0.2, 0.5]) {
    const q = s.at(u + a * w, v + c * h);
    lift = Math.max(lift, (q[0] - p[0]) * n[0] + (q[1] - p[1]) * n[1] + (q[2] - p[2]) * n[2]);
  }
  return lift + 0.004;
}
