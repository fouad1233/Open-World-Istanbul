/** Walls with real openings, and arches. */
import type { ModelBuilderApi, OpeningSpec, PrimitiveOptions, Vec2, Vec3 } from '@contracts';
import { polygon, quad } from './flat.ts';
import { inset, openingOutline, oriented, triangulate } from './geometry2d.ts';
import { compose } from './matrix.ts';
import { CREASE_COS, type Pen } from './pen.ts';
import { box } from './solids.ts';

type WallOptions = NonNullable<Parameters<ModelBuilderApi['wall']>[4]>;
type ArchOptions = NonNullable<Parameters<ModelBuilderApi['arch']>[3]>;

export function wall(p: Pen, length: number, h: number, thickness: number, openings: readonly OpeningSpec[] = [], opts: WallOptions = {}): void {
  p.need('length', length, 'h', h, 'thickness', thickness);
  checkOpenings(p, length, h, openings);
  const reveal = Math.min(thickness, opts.reveal ?? 0.22);
  // (s, y) as seen from outside: s runs to the right, which is -x in the model frame.
  const to = (s: number, y: number, z: number): Vec3 => [length / 2 - s, y, z];
  const outlines = openings.map((o) => openingOutline(o.w, o.h, o.shape, p.lod === 0 ? 12 : 6).map(([x, y]) => [o.x + x, o.y + y] as Vec2));
  p.placed(opts, () => {
    if (p.lod === 0) {
      const outer: Vec2[] = [[0, 0], [length, 0], [length, h], [0, h]];
      const holes = outlines.map((q) => oriented(q, false));
      const tris = triangulate(outer, holes);
      const ids = [outer, ...holes].flat().map(([s, y]) => p.vertex(...to(s, y, 0), 0, 0, -1, s, y));
      for (let i = 0; i < tris.length; i += 3) p.triangle(ids[tris[i]!]!, ids[tris[i + 1]!]!, ids[tris[i + 2]!]!);
      for (const ring of outlines) {
        const s = p.soup.start();
        const at = (q: Vec2, z: number): number => s.point(length / 2 - q[0], q[1], z);
        for (let i = 0; i < ring.length; i++) {
          const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
          s.quad(at(b, 0), at(a, 0), at(a, reveal), at(b, reveal));
        }
        p.facets(CREASE_COS);
      }
    } else {
      quad(p, to(0, 0, 0), to(length, 0, 0), to(length, h, 0), to(0, h, 0));
    }
    quad(p, to(0, h, 0), to(length, h, 0), to(length, h, thickness), to(0, h, thickness));
    if (p.lod === 0) {
      quad(p, to(length, 0, 0), to(length, 0, thickness), to(length, h, thickness), to(length, h, 0));
      quad(p, to(0, 0, thickness), to(0, 0, 0), to(0, h, 0), to(0, h, thickness));
    }
    p.withState(() => {
      const glassZ = p.lod === 0 ? reveal : -0.02;
      if (opts.glass !== 'none') {
        p.setMaterial(opts.glass ?? 'window');
        for (const ring of outlines) polygon(p, ring.map(([s, y]) => to(s, y, glassZ)));
      }
      if (p.lod > 0 || opts.frame === 'none') return;
      p.setMaterial(opts.frame ?? 'wood-painted');
      openings.forEach((o, i) => {
        const ring = outlines[i]!;
        const f = Math.min(0.07, o.w * 0.12);
        const inner = inset(ring, f);
        for (let k = 0; k < ring.length; k++) {
          const j = (k + 1) % ring.length;
          quad(p, to(...ring[k]!, glassZ - 0.03), to(...ring[j]!, glassZ - 0.03), to(...inner[j]!, glassZ - 0.03), to(...inner[k]!, glassZ - 0.03));
        }
        if (o.shape === 'circle') return;
        const bar = (s: number, y: number, w: number, hh: number): void => p.inside(compose(to(s, y, glassZ - 0.025), [0, 0, 0], [1, 1, 1]), () => box(p, w, hh, 0.03, { skip: 'kb' }));
        if (o.w > 0.7) bar(o.x, o.y + f, 0.05, o.h - f * 2);
        if (o.h > 1.4) bar(o.x, o.y + o.h * 0.68, o.w - f * 2, 0.05);
      });
    });
  });
}

/** Openings outside the wall or inside each other give torn faces, not an exception, so say it. */
function checkOpenings(p: Pen, length: number, h: number, openings: readonly OpeningSpec[]): void {
  const e = 1e-4;
  openings.forEach((o, i) => {
    p.need(`openings[${i}].w`, o.w, `openings[${i}].h`, o.h);
    const [l, r] = [o.x - o.w / 2, o.x + o.w / 2];
    if (l < -e || r > length + e || o.y < -e || o.y + o.h > h + e) {
      p.doubt(`openings[${i}] sticks out of the wall: it covers x ${l.toFixed(2)}..${r.toFixed(2)}, y ${o.y.toFixed(2)}..${(o.y + o.h).toFixed(2)} of a ${length.toFixed(2)} x ${h.toFixed(2)} m wall (x is measured from the left end)`);
    }
    for (let j = 0; j < i; j++) {
      const q = openings[j]!;
      if (Math.abs(q.x - o.x) < (q.w + o.w) / 2 - e && q.y < o.y + o.h - e && o.y < q.y + q.h - e) p.doubt(`openings[${j}] and openings[${i}] overlap`);
    }
  });
}

export function arch(p: Pen, w: number, h: number, depth: number, opts: ArchOptions = {}): void {
  p.need('w', w, 'h', h, 'depth', depth);
  const [W, H] = [w / 2 + (opts.pier ?? 0.5), h + (opts.top ?? 0.5)];
  // Opening curve without its sill, from the right foot over the crown to the left foot.
  const curve = openingOutline(w, h, opts.shape ?? 'round', p.lod === 0 ? 16 : p.lod === 1 ? 8 : 4).slice(1);
  if (curve[curve.length - 1]![1] > 1e-6) curve.push([-w / 2, 0]);
  p.placed(opts, () => {
    const ring = oriented([[W, 0], [W, H], [-W, H], [-W, 0], ...[...curve].reverse()], true);
    const tris = triangulate(ring);
    const z = depth / 2;
    for (const side of [-1, 1]) {
      const ids = ring.map(([x, y]) => p.vertex(x, y, side * z, 0, 0, side, x, y));
      for (let i = 0; i < tris.length; i += 3) p.triangle(ids[tris[i]!]!, ids[tris[i + (side > 0 ? 1 : 2)]!]!, ids[tris[i + (side > 0 ? 2 : 1)]!]!);
    }
    const s = p.soup.start();
    for (let i = 0; i < curve.length - 1; i++) {
      const a = curve[i]!, b = curve[i + 1]!;
      const A = s.point(a[0], a[1], z), B = s.point(a[0], a[1], -z), C = s.point(b[0], b[1], -z), D = s.point(b[0], b[1], z);
      s.tri(A, C, B);
      s.tri(A, D, C);
    }
    p.facets(CREASE_COS);
    quad(p, [W, 0, z], [W, 0, -z], [W, H, -z], [W, H, z]);
    quad(p, [-W, 0, -z], [-W, 0, z], [-W, H, z], [-W, H, -z]);
    quad(p, [-W, H, z], [W, H, z], [W, H, -z], [-W, H, -z]);
  });
}
