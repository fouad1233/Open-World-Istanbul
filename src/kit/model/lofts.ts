/** Shapes that follow a plan, a path or a row of sections. */
import type { ExtrudeOptions, LoftSection, Vec2, Vec3 } from '@contracts';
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
      for (let i = 0; i < ring.length; i++) {
        const j = (i + 1) % ring.length, a = ring[i]!, b = ring[j]!;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        s.quad(corner(a, y0, u), corner(b, y0, u + l), corner(top[j]!, y1, u + l), corner(top[i]!, y1, u));
        u += l;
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
  let u = 0;
  for (let i = 0; i < segs; i++) {
    const j = (i + 1) % n, u1 = u + lens[i]!;
    let v = 0;
    for (let k = 0; k < profile.length - 1; k++) {
      const a = profile[k]!, b = profile[k + 1]!, v1 = v + Math.hypot(b[0] - a[0], b[1] - a[1]);
      s.quad(at(i, a, u, v), at(j, a, u1, v), at(j, b, u1, v1), at(i, b, u, v1));
      v = v1;
    }
    u = u1;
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

export function tube(p: Pen, path: readonly Vec3[], radius: number, opts: { segments?: number; closed?: boolean } = {}): void {
  p.need('radius', radius);
  const n = path.length;
  if (n < 2) throw new ModelError(`the path needs at least 2 points, got ${n}`);
  const sides = Math.max(3, p.lod === 0 ? (opts.segments ?? 8) : Math.min(opts.segments ?? 8, p.lod === 1 ? 5 : 3));
  const rings = tubeRings(path, opts.closed ?? false);
  const at = (r: TubeRing, k: number): number => {
    const a = (TAU * k) / sides, cu = Math.cos(a), cv = Math.sin(a);
    const nx = r.u[0] * cu + r.v[0] * cv, ny = r.u[1] * cu + r.v[1] * cv, nz = r.u[2] * cu + r.v[2] * cv;
    return p.vertex(r.c[0] + nx * radius, r.c[1] + ny * radius, r.c[2] + nz * radius, nx, ny, nz, a * radius, r.s);
  };
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const a = at(rings[i]!, k), b = at(rings[i]!, k + 1), c = at(rings[i + 1]!, k + 1), d = at(rings[i + 1]!, k);
      p.triangle(a, b, c);
      p.triangle(a, c, d);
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

export function loft(p: Pen, sections: readonly LoftSection[], opts: { smooth?: boolean; capStart?: boolean; capEnd?: boolean; closed?: boolean } = {}): void {
  if (sections.length < 2) throw new ModelError(`needs at least 2 sections, got ${sections.length}`);
  const count = sections[0]!.outline.length;
  sections.forEach((s, i) => {
    if (s.outline.length !== count) throw new ModelError(`every section needs the same number of points: section 0 has ${count}, section ${i} (z = ${s.z}) has ${s.outline.length}`);
  });
  const ordered = sections[0]!.z <= sections[sections.length - 1]!.z ? sections : [...sections].reverse();
  let area = 0;
  for (const s of ordered) for (let i = 0, j = count - 1; i < count; j = i++) area += s.outline[j]![0] * s.outline[i]![1] - s.outline[i]![0] * s.outline[j]![1];
  const ringOf = (s: LoftSection): readonly Vec2[] => (area >= 0 ? s.outline : [...s.outline].reverse());
  const edges = opts.closed === false ? count - 1 : count;
  const soup = p.soup.start();
  for (let i = 0; i < ordered.length - 1; i++) {
    const s0 = ordered[i]!, s1 = ordered[i + 1]!, r0 = ringOf(s0), r1 = ringOf(s1);
    let u = 0;
    for (let k = 0; k < edges; k++) {
      const j = (k + 1) % count, u1 = u + Math.hypot(r0[j]![0] - r0[k]![0], r0[j]![1] - r0[k]![1]);
      soup.quad(
        soup.pointUv(r0[k]![0], r0[k]![1], s0.z, u, s0.z), soup.pointUv(r0[j]![0], r0[j]![1], s0.z, u1, s0.z),
        soup.pointUv(r1[j]![0], r1[j]![1], s1.z, u1, s1.z), soup.pointUv(r1[k]![0], r1[k]![1], s1.z, u, s1.z),
      );
      u = u1;
    }
  }
  p.facets(opts.smooth === false ? FLAT : CREASE_COS);
  const cap = (s: LoftSection, front: boolean): void => {
    const bad = crossingEdges(s.outline);
    if (bad) p.doubt(`the section at z = ${s.z} crosses itself: ${bad}`);
    const ring = oriented(s.outline, true);
    const tris = triangulate(ring);
    const pts = ring.map(([x, y]): Vec3 => [x, y, s.z]);
    for (let t = 0; t < tris.length; t += 3) tri(p, pts[tris[t]!]!, pts[tris[t + (front ? 2 : 1)]!]!, pts[tris[t + (front ? 1 : 2)]!]!);
  };
  if (opts.capStart !== false && opts.closed !== false) cap(ordered[0]!, true);
  if (opts.capEnd !== false && opts.closed !== false) cap(ordered[ordered.length - 1]!, false);
}
