import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { bar, pane, slab } from '../houses/shapes.ts';
import { lay, MASONRY, type Stone } from './stone.ts';

const TRIM = MASONRY.dolmabahce.trim;

/** Light stone garland between two rosettes, `w` wide; its ends are at y = 0 on a wall at z = 0. */
export function festoon(b: ModelBuilderApi, o: { w: number; drop?: number; stone?: Stone }): void {
  if (!b.detail) return;
  const n = 6, drop = o.drop ?? o.w * 0.26, at = (i: number): Vec2 => { const t = (i / n) * 2 - 1; return [-t * o.w * 0.5, -drop * (1 - t * t)]; };
  lay(b, o.stone ?? TRIM);
  for (let i = 0; i < n; i++) {
    const [a, c] = [at(i), at(i + 1)], fat = (k: number): number => 0.035 + 0.055 * (1 - Math.abs((k / n) * 2 - 1)), [p, q] = [fat(i), fat(i + 1)];
    b.quad([a[0], a[1], -0.1], [c[0], c[1], -0.1], [c[0], c[1] + q, 0], [a[0], a[1] + p, 0]);
    b.quad([a[0], a[1] - p, 0], [c[0], c[1] - q, 0], [c[0], c[1], -0.1], [a[0], a[1], -0.1]);
  }
  for (const s of [1, -1]) {
    b.box(0.16, 0.16, 0.1, { x: s * o.w * 0.5, y: -0.08, z: -0.05, skip: 'k', bevel: 0.03 });
    b.box(0.07, drop * 1.1, 0.05, { x: s * o.w * 0.5, y: -0.08 - drop * 1.1, z: -0.025, skip: 'kt', taper: 1.4 });
  }
}

/** Disc with rays and an oval field: the Ottoman sun that carries the sultan's tughra; centre at y = 0. */
export function sunburst(b: ModelBuilderApi, o: { r?: number; sprays?: boolean; gilded?: boolean; stone?: Stone } = {}): void {
  if (!b.detail) return;
  const r = o.r ?? 0.6, rays = 20;
  if (o.gilded) b.mat('gold');
  else lay(b, o.stone ?? TRIM);
  for (let i = 0; i < rays; i++) {
    const a = (i / rays) * Math.PI * 2, w = Math.PI / rays, R = r * (i % 2 ? 1.25 : 1), p = (ang: number, d: number, z: number): Vec3 => [d * Math.cos(ang), d * Math.sin(ang), z];
    b.tri(p(a, R, -0.01), p(a - w, r * 0.6, -0.02), p(a, r * 0.55, -0.12)).tri(p(a, R, -0.01), p(a, r * 0.55, -0.12), p(a + w, r * 0.6, -0.02));
  }
  const oval = (k: number): Vec2[] => Array.from({ length: 14 }, (_, i): Vec2 => [r * k * Math.cos((i / 14) * Math.PI * 2), r * k * 1.1 * Math.sin((i / 14) * Math.PI * 2)]);
  slab(b, oval(0.62), -0.17, 0.12);
  b.mat('marble', '#2f4c3f');
  pane(b, oval(0.48), -0.175);
  b.mat('gold');
  // Three hastae and a bow: the outline of a tughra.
  for (const x of [-0.12, 0, 0.12]) b.quad([(x + 0.03) * r, -0.1 * r, -0.18], [(x - 0.03) * r, -0.1 * r, -0.18], [(x - 0.03) * r, 0.36 * r, -0.18], [(x + 0.03) * r, 0.36 * r, -0.18]);
  b.quad([0.32 * r, -0.22 * r, -0.18], [-0.28 * r, -0.26 * r, -0.18], [-0.32 * r, -0.04 * r, -0.18], [0.24 * r, -0.08 * r, -0.18]);
  if (!o.sprays) return;
  if (!o.gilded) lay(b, o.stone ?? TRIM);
  for (const s of [1, -1]) for (let i = 0; i < 6; i++) {
    const x = s * r * (0.95 + i * 0.42), y = -r * (0.62 - Math.sin(i * 0.4) * 0.12), l = r * (0.62 - i * 0.05);
    for (const up of [1, -0.5]) b.tri([x + up * 0.1 * r, y, -0.09], [x - up * 0.1 * r, y, -0.09], [x + s * l * 0.45, y + up * l, -0.02]);
  }
}

/** Framed panel with a rosette and acanthus scrolls, the carved skin of Küçüksu; foot at y = 0. */
export function reliefPanel(b: ModelBuilderApi, o: { w: number; h: number; stone?: Stone }): void {
  if (!b.detail) return;
  const { w, h } = o, e = Math.min(w, h) * 0.09, tall = h > w;
  lay(b, o.stone ?? TRIM);
  for (const s of [1, -1]) bar(b, s * (w - e) / 2, 0, -0.04, e, h, 0.08);
  for (const y of [0, h - e]) bar(b, 0, y, -0.04, w - e * 2, e, 0.08);
  const long = (tall ? h : w) * 0.5 - e * 2, wide = (tall ? w : h) * 0.5 - e * 1.6, n = Math.max(2, Math.round(long / (wide * 0.8)));
  const put = (u: number, v: number, z: number): Vec3 => (tall ? [v, h / 2 + u, z] : [-u, h / 2 + v, z]);
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2, R = wide * 0.55;
    b.tri([R * Math.cos(a1), h / 2 + R * Math.sin(a1), 0], [R * Math.cos(a0), h / 2 + R * Math.sin(a0), 0], [0, h / 2, -0.13]);
  }
  for (const s of [1, -1]) for (let i = 0; i < n; i++) {
    const u0 = s * (wide * 0.6 + ((long - wide * 0.6) * i) / n), u1 = s * (wide * 0.6 + ((long - wide * 0.6) * (i + 1)) / n), um = (u0 + u1) / 2, k = wide * (1 - (i / n) * 0.45);
    for (const t of [1, -1]) {
      const p = [put(u0, 0, -0.03), put(um, t * k, 0), put(um + (u1 - u0) * 0.12, t * k * 0.35, -0.11), put(u1, 0, -0.03)] as const;
      if (s * t < 0) b.tri(p[0], p[1], p[2]).tri(p[2], p[1], p[3]);
      else b.tri(p[0], p[2], p[1]).tri(p[2], p[3], p[1]);
    }
  }
}

/** Crowning shell between two scrolls, for gates, dormers and fountain backs; foot at y = 0. */
export function shellCrest(b: ModelBuilderApi, o: { w: number; stone?: Stone }): void {
  if (!b.detail) return;
  const r = o.w * 0.3, n = 9;
  lay(b, o.stone ?? TRIM);
  for (let i = 0; i < n; i++) {
    const a0 = Math.PI * (i / n), a1 = Math.PI * ((i + 1) / n), am = (a0 + a1) / 2, p = (a: number, k: number, z: number): Vec3 => [r * k * Math.cos(a), r * k * Math.sin(a) * 1.15, z];
    b.tri([0, 0, -0.16], p(am, 1.08, -0.2), p(a0, 0.96, -0.06)).tri([0, 0, -0.16], p(a1, 0.96, -0.06), p(am, 1.08, -0.2));
    b.quad(p(am, 1.08, 0.1), p(am, 1.08, -0.2), p(a1, 0.96, -0.06), p(a1, 0.96, 0.1)).quad(p(a0, 0.96, 0.1), p(a0, 0.96, -0.06), p(am, 1.08, -0.2), p(am, 1.08, 0.1));
  }
  b.polygon([...Array.from({ length: n + 1 }, (_, i): Vec3 => [r * Math.cos((Math.PI * i) / n), r * Math.sin((Math.PI * i) / n) * 1.12, 0.1])]);
  for (const s of [1, -1]) {
    b.at({ x: s * r * 1.35, y: r * 0.3, z: 0.05, rx: -Math.PI / 2 }, () => b.cylinder(r * 0.3, 0.2, { segments: 10 }).cylinder(r * 0.13, 0.25, { segments: 6 }));
    slab(b, s > 0 ? [[r * 0.9, 0], [r * 1.7, 0], [r * 1.3, r * 0.3]] : [[-r * 1.7, 0], [-r * 0.9, 0], [-r * 1.3, r * 0.3]], -0.1, 0.18);
  }
}
