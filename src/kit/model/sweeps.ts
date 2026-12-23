/** Shapes that follow a plan or a path. */
import type { ExtrudeOptions, Vec2, Vec3 } from '@contracts';
import { ModelError } from './errors.ts';
import { polygon, tri } from './flat.ts';
import { contains, crossingEdges, inset, oriented, triangulate } from './geometry2d.ts';
import { cross, normalize } from './helpers.ts';
import { CREASE_COS, FLAT, TAU, type Pen } from './pen.ts';

export function extrude(p: Pen, outline: readonly Vec2[], h: number, opts: ExtrudeOptions = {}): void {
  p.need('h', h);
  // Work in (x, -z) so that counter-clockwise means the same as on a map.
  const outer = oriented(outline.map(([x, z]) => [x, -z] as Vec2), true);
  const holes = (opts.holes ?? []).map((hole) => oriented(hole.map(([x, z]) => [x, -z] as Vec2), false));
  const caps = opts.caps ?? 'both';
  const k = opts.taper ?? 1;
  const bevel = p.detail ? Math.min(opts.bevel ?? 0, h / 2) : 0;
  const wall = h - bevel;
  if (caps !== 'none') {
    const bad = crossingEdges(outer);
    if (bad) p.doubt(`the outline crosses itself: ${bad} (shown as x, -z)`);
    holes.forEach((hole, i) => {
      if (!hole.some(([x, y]) => contains(outer, x, y))) p.doubt(`hole ${i} lies outside the outline`);
    });
  }
  p.placed(opts, () => {
    const lift = (q: Vec2, y: number): Vec3 => {
      const s = 1 + ((k - 1) * y) / (h || 1);
      return [q[0] * s, y, -q[1] * s];
    };
    const side = (ring: readonly Vec2[], y0: number, y1: number, top: readonly Vec2[]): void => {
      const s = p.soup.start();
      const corner = (q: Vec2, y: number, u: number): number => {
        const f = 1 + ((k - 1) * y) / (h || 1);
        return s.pointUv(q[0] * f, y, -q[1] * f, u, y);
      };
      let u = 0;
      for (let i = 0; i <= ring.length; i++) {
        const j = i % ring.length, a = ring[j]!;
        if (i > 0) u += Math.hypot(a[0] - ring[i - 1]![0], a[1] - ring[i - 1]![1]);
        const c = corner(a, y0, u), d = corner(top[j]!, y1, u);
        if (i > 0) s.quad(c - 2, c, d, d - 2);
      }
      p.facets(opts.smooth ? CREASE_COS : FLAT);
    };
    side(outer, 0, wall, outer);
    const topRing = bevel > 0 ? inset(outer, bevel) : outer;
    if (bevel > 0) side(outer, wall, h, topRing);
    for (const hole of holes) side(hole, 0, h, hole);
    const lid = (ring: readonly Vec2[], y: number, up: boolean): void => {
      const tris = triangulate(ring, holes);
      const ids = [ring, ...holes].flat().map((q) => p.vertex(...lift(q, y), 0, up ? 1 : -1, 0, q[0], q[1]));
      for (let i = 0; i < tris.length; i += 3) {
        const a = ids[tris[i]!]!, b = ids[tris[i + 1]!]!, c = ids[tris[i + 2]!]!;
        if (up) p.triangle(a, b, c);
        else p.triangle(a, c, b);
      }
    };
    if (caps === 'both' || caps === 'top') lid(topRing, h, true);
    if (caps === 'both' || caps === 'bottom') lid(outer, 0, false);
  });
}

export function sweep(p: Pen, profile: readonly Vec2[], path: readonly Vec3[], opts: { closed?: boolean; capEnds?: boolean; smooth?: boolean } = {}): void {
  const n = path.length;
  if (n < 2) throw new ModelError(`the path needs at least 2 points, got ${n}`);
  if (profile.length < 2) throw new ModelError(`the profile needs at least 2 points, got ${profile.length}`);
  const segs = opts.closed ? n : n - 1;
  const right: Vec2[] = [];
  const lens: number[] = [];
  for (let i = 0; i < segs; i++) {
    const a = path[i]!, b = path[(i + 1) % n]!;
    const dx = b[0] - a[0], dz = b[2] - a[2];
    const l = Math.hypot(dx, dz) || 1e-9;
    right.push([-dz / l, dx / l]);
    lens.push(Math.hypot(dx, b[1] - a[1], dz));
  }
  const mitre = path.map((_, i): Vec2 => {
    const q = i > 0 ? right[i - 1]! : opts.closed ? right[segs - 1]! : right[0]!;
    const r = i < segs ? right[i]! : opts.closed ? right[0]! : right[segs - 1]!;
    const k = 1 + q[0] * r[0] + q[1] * r[1];
    return k < 0.2 ? r : [(q[0] + r[0]) / k, (q[1] + r[1]) / k];
  });
  const s = p.soup.start();
  const at = (i: number, q: Vec2, u: number, v: number): number => {
    const o = path[i]!, m = mitre[i]!;
    return s.pointUv(o[0] + m[0] * q[0], o[1] + q[1], o[2] + m[1] * q[0], u, v);
  };
  const row = profile.length;
  let u = 0;
  for (let i = 0; i <= segs; i++) {
    let v = 0;
    for (let k = 0; k < row; k++) {
      if (k > 0) v += Math.hypot(profile[k]![0] - profile[k - 1]![0], profile[k]![1] - profile[k - 1]![1]);
      const c = at(i % n, profile[k]!, u, v);
      if (i > 0 && k > 0) s.quad(c - row - 1, c - 1, c, c - row);
    }
    u += lens[i] ?? 0;
  }
  p.facets(opts.smooth ? CREASE_COS : FLAT);
  if (!opts.capEnds || opts.closed) return;
  const bad = crossingEdges(profile);
  if (bad) p.doubt(`the profile crosses itself: ${bad}`);
  const tris = triangulate(profile);
  for (const [i, front] of [[0, true], [n - 1, false]] as const) {
    const o = path[i]!, m = mitre[i]!;
    const pts = profile.map((q): Vec3 => [o[0] + m[0] * q[0], o[1] + q[1], o[2] + m[1] * q[0]]);
    // Triangles run counter-clockwise in (outwards, up), which looks back along the path.
    for (let t = 0; t < tris.length; t += 3) tri(p, pts[tris[t]!]!, pts[tris[t + (front ? 1 : 2)]!]!, pts[tris[t + (front ? 2 : 1)]!]!);
  }
}

export interface TubeOptions {
  segments?: number;
  closed?: boolean;
  /** Bending radius of the corners: a pipe with elbows. */
  elbow?: number;
  /** Radius of the joints at both sides of every elbow and at the ends. */
  collar?: number;
}

export function tube(p: Pen, given: readonly Vec3[], radius: number, opts: TubeOptions = {}): void {
  p.need('radius', radius);
  if (given.length < 2) throw new ModelError(`the path needs at least 2 points, got ${given.length}`);
  const joints: Array<[Vec3, Vec3]> = [];
  const path = opts.elbow && p.lod < 2 ? bent(given, opts.elbow, p.lod === 0 ? 5 : 2, opts.closed ?? false, joints) : given;
  const sides = Math.max(3, p.lod === 0 ? (opts.segments ?? 8) : Math.min(opts.segments ?? 8, p.lod === 1 ? 5 : 3));
  const rings = tubeRings(path, opts.closed ?? false);
  const at = (r: TubeRing, k: number): number => {
    const a = (TAU * k) / sides, cu = Math.cos(a), cv = Math.sin(a);
    const nx = r.u[0] * cu + r.v[0] * cv, ny = r.u[1] * cu + r.v[1] * cv, nz = r.u[2] * cu + r.v[2] * cv;
    return p.vertex(r.c[0] + nx * radius, r.c[1] + ny * radius, r.c[2] + nz * radius, nx, ny, nz, a * radius, r.s);
  };
  rings.forEach((r, i) => {
    for (let k = 0; k <= sides; k++) {
      const c = at(r, k);
      if (i === 0 || k === 0) continue;
      p.triangle(c - sides - 2, c - sides - 1, c);
      p.triangle(c - sides - 2, c, c - 1);
    }
  });
  if (opts.collar && p.detail) {
    for (const [at, d] of joints) {
      const half = opts.collar * 0.5;
      tube(p, [[at[0] - d[0] * half, at[1] - d[1] * half, at[2] - d[2] * half], [at[0] + d[0] * half, at[1] + d[1] * half, at[2] + d[2] * half]], opts.collar, { segments: sides });
    }
  }
  if (opts.closed || radius <= 0.02 || p.lod === 2) return;
  for (const [r, k] of [[rings[0]!, -1], [rings[rings.length - 1]!, 1]] as const) {
    const pts = Array.from({ length: sides }, (_, i): Vec3 => {
      const a = (TAU * i) / sides, cu = Math.cos(a), cv = Math.sin(a);
      return [r.c[0] + (r.u[0] * cu + r.v[0] * cv) * radius, r.c[1] + (r.u[1] * cu + r.v[1] * cv) * radius, r.c[2] + (r.u[2] * cu + r.v[2] * cv) * radius];
    });
    polygon(p, k > 0 ? pts : pts.reverse());
  }
}

/** Replaces corners by arcs. `joints` collects where the straight pieces end, with their direction. */
function bent(path: readonly Vec3[], radius: number, pieces: number, closed: boolean, joints: Array<[Vec3, Vec3]>): Vec3[] {
  const n = path.length, out: Vec3[] = [];
  const add = (a: Vec3, b: Vec3, t: number): Vec3 => [a[0] + b[0] * t, a[1] + b[1] * t, a[2] + b[2] * t];
  const way = (a: Vec3, b: Vec3): Vec3 => normalize([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  const far = (a: Vec3, b: Vec3): number => Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  path.forEach((q, i) => {
    if (!closed && (i === 0 || i === n - 1)) {
      out.push(q);
      joints.push([q, i === 0 ? way(q, path[1]!) : way(path[n - 2]!, q)]);
      return;
    }
    const before = path[(i + n - 1) % n]!, after = path[(i + 1) % n]!;
    const a = way(q, before), b = way(q, after);
    const half = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / 2;
    if (half > 1.55) {
      out.push(q);
      return;
    }
    // Length from the corner to where the arc starts; two elbows may meet in the middle of a short piece.
    const reach = Math.min(radius / Math.tan(half), far(q, before) / 2, far(q, after) / 2), r = reach * Math.tan(half);
    const axis = normalize(add(a, b, 1)), centre = add(q, axis, r / Math.sin(half));
    const from = add(q, a, reach), to = add(q, b, reach);
    const u = way(centre, from), w = way(centre, to), open = Math.PI - half * 2;
    for (let k = 0; k <= pieces; k++) {
      const t = (open * k) / pieces, s = Math.sin(open);
      const [cu, cw] = [Math.sin(open - t) / s, Math.sin(t) / s];
      out.push([centre[0] + (u[0] * cu + w[0] * cw) * r, centre[1] + (u[1] * cu + w[1] * cw) * r, centre[2] + (u[2] * cu + w[2] * cw) * r]);
    }
    joints.push([from, a], [to, b]);
  });
  return out;
}

/** Centre, two directions across the path, and the length walked so far. */
export interface TubeRing {
  c: Vec3;
  u: Vec3;
  v: Vec3;
  s: number;
}

/** Frames along a path that turn as little as possible. */
export function tubeRings(path: readonly Vec3[], closed: boolean): TubeRing[] {
  const n = path.length;
  const rings: TubeRing[] = [];
  let normal: Vec3 | null = null;
  let s = 0;
  for (let i = 0; i < (closed ? n + 1 : n); i++) {
    const a = path[closed ? ((i % n) + n - 1) % n : Math.max(0, i - 1)]!, b = path[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
    const d = normalize([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const ref: Vec3 = normal ?? (Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
    const u = (normal = normalize(cross(d, cross(ref, d))));
    const c = path[i % n]!;
    if (i > 0) s += Math.hypot(c[0] - rings[i - 1]!.c[0], c[1] - rings[i - 1]!.c[1], c[2] - rings[i - 1]!.c[2]);
    rings.push({ c, u, v: cross(d, u), s });
  }
  return rings;
}

export function cable(p: Pen, a: Vec3, b: Vec3, sag: number, radius: number, segments = 16): void {
  tube(p, hanging(a, b, sag, Math.max(2, p.lod === 0 ? segments : Math.ceil(segments / (p.lod * 2)))), radius, { segments: 6 });
}

/** Points of a line that hangs `sag` metres low in the middle. */
export function hanging(a: Vec3, b: Vec3, sag: number, n: number): Vec3[] {
  return Array.from({ length: n + 1 }, (_, i): Vec3 => {
    const t = i / n;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  });
}
