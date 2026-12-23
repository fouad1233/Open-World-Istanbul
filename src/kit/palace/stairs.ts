import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { pedestal } from './columns.ts';
import { baluster, stoneBalustrade, urn } from './entablature.ts';
import { lay, MASONRY, type Stone } from './stone.ts';

const TRIM = MASONRY.dolmabahce.trim;

export interface GrandStairsOptions {
  w: number;
  /** Height of the terrace at the top. */
  h: number;
  /** Depth of one tread. */
  tread?: number;
  /** Stepped side walls with pedestals and urns. */
  cheeks?: boolean;
  /** Steps on three sides, without side walls. */
  open?: boolean;
  stone?: Stone;
}

/** Depth that stairs of a height need. */
export const stairsDepth = (h: number, tread = 0.36): number => Math.max(2, Math.round(h / 0.16)) * tread;

/** Wide straight stairs that climb from the front (-Z) to a terrace edge at z = 0. */
export function grandStairs(b: ModelBuilderApi, o: GrandStairsOptions): void {
  const stone = o.stone ?? TRIM, n = Math.max(2, Math.round(o.h / 0.16)), tread = o.tread ?? 0.36, depth = n * tread, rise = o.h / n;
  lay(b, stone);
  if (o.open) {
    for (let i = 0; i < (b.lod === 0 ? n : 2); i++) {
      const k = b.lod === 0 ? 1 : n / 2, out = (n - i * k) * tread, y = i * k * rise;
      b.box(o.w + out * 2, rise * k, out, { y, z: -out / 2, skip: 'bk' }).collideBox(o.w + out * 2, rise * k, out, { y, z: -out / 2 });
    }
    return;
  }
  b.at(0, 0, -depth, () => {
    b.solid(() => b.stairs(o.w, rise, tread, b.lod === 2 ? 2 : n, b.lod === 2 ? { z: 0 } : {}));
    if (o.cheeks === false || b.lod === 2) return;
    for (const s of [1, -1]) {
      const x = s * (o.w / 2 + 0.4);
      lay(b, stone);
      for (const [from, to, h] of [[0, 0.5, o.h * 0.5], [0.5, 1, o.h]] as const) b.box(0.8, h + 0.25, depth * (to - from), { x, z: depth * ((from + to) / 2), skip: 'b' }).box(1, 0.16, depth * (to - from) + 0.2, { x, y: h + 0.25, z: depth * ((from + to) / 2) }).collideBox(0.8, h + 0.4, depth * (to - from), { x, z: depth * ((from + to) / 2) });
      if (b.detail) b.at(x, o.h * 0.5 + 0.41, depth * 0.2, () => { pedestal(b, { w: 0.6, h: 0.5, stone }); b.at(0, 0.5, 0, () => urn(b, { h: 1.1, stone })); });
    }
  });
}

/** Two curved flights that meet on a landing in front of a door, with a basin niche between them (Küçüksu, Ihlamur). */
export function horseshoeStairs(b: ModelBuilderApi, o: { h: number; r?: number; w?: number; landing?: number; fountain?: boolean; stone?: Stone }, shared?: Parts): void {
  const { h } = o, stone = o.stone ?? MASONRY.marble.trim, w = o.w ?? 1.7, r = o.r ?? h * 1.7, land = o.landing ?? 2.2, n = Math.max(3, Math.round(h / 0.165)), rise = h / n, sweep = Math.PI * 0.5;
  withParts(b, shared, (parts) => {
    // Landing before the door, back edge at z = 0.
    lay(b, stone).box(land + 0.6, h, 2, { z: -1, skip: 'bk' }).collideBox(land + 0.6, h, 2, { z: -1 });
    if (b.lod === 2) return;
    b.box(land + 0.9, 0.16, 2.2, { y: h - 0.16, z: -1.05 });
    parts.at(b, { x: 0, y: h, z: -1.92 }, () => stoneBalustrade(b, { length: land + 0.4, h: 0.95, fine: true, bay: 4, collide: true, stone }, parts));
    if (o.fountain !== false && b.detail) {
      b.mat('marble', '#d8d2c6').at(0, 0, -2.02, () => b.lathe([[0.2, 0], [0.75, 0.5], [0.85, 0.7], [0.7, 0.7], [0.5, 0.52], [0, 0.5]], { segments: 12, caps: false, start: 0, sweep: Math.PI }));
      b.mat('glass-dark', '#3b5a60').cylinder(0.68, 0.02, { y: 0.62, z: -2.02, segments: 12, start: 0, sweep: Math.PI });
    }
    for (const s of [1, -1]) {
      // Each flight leaves the side of the landing and swings a quarter circle to the front.
      const c: Vec2 = [s * (land / 2 + 0.3), -1 - r];
      const at = (R: number, t: number): Vec2 => [c[0] + s * R * Math.sin(t), c[1] + R * Math.cos(t)];
      const inner = r - w / 2, outer = r + w / 2, steps = b.lod === 0 ? n : 5;
      const quad = (p: Vec3, q: Vec3, v: Vec3, u: Vec3): void => void (s > 0 ? b.quad(p, q, v, u) : b.quad(u, v, q, p));
      lay(b, stone);
      b.solid(() => {
        for (let i = 0; i < steps; i++) {
          const y = h - (i * h) / steps, low = h - ((i + 1) * h) / steps, a = (sweep * i) / steps, e = (sweep * (i + 1)) / steps;
          const [ia, ie, oa, oe] = [at(inner, a), at(inner, e), at(outer, a), at(outer, e)];
          quad([oa[0], y, oa[1]], [oe[0], y, oe[1]], [ie[0], y, ie[1]], [ia[0], y, ia[1]]);
          quad([ie[0], low, ie[1]], [ie[0], y, ie[1]], [oe[0], y, oe[1]], [oe[0], low, oe[1]]);
          quad([ia[0], 0, ia[1]], [ia[0], y, ia[1]], [ie[0], y, ie[1]], [ie[0], 0, ie[1]]);
          quad([oe[0], 0, oe[1]], [oe[0], y, oe[1]], [oa[0], y, oa[1]], [oa[0], 0, oa[1]]);
        }
      });
      if (!b.detail) continue;
      for (const R of [inner + 0.12, outer - 0.12]) {
        const rail = Array.from({ length: 9 }, (_, i): Vec3 => { const t = (sweep * i) / 8, q = at(R, t); return [q[0], h * (1 - i / 8) + 0.05, q[1]]; });
        for (const [y, t] of [[0, 0.1], [0.82, 0.13]] as const) b.sweep([[-0.12, y], [0.12, y], [0.12, y + t], [-0.12, y + t], [-0.12, y]], rail, { capEnds: true });
        const m = Math.round((R * sweep) / 0.26);
        for (let i = 1; i < m; i++) { const t = (sweep * i) / m, q = at(R, t); parts.add(`stair-baluster${stone.tint}`, { x: q[0], y: h * (1 - i / m) + 0.13, z: q[1] }, () => { lay(b, stone); baluster(b, 0.76, true); }); }
        const end = at(R, sweep);
        parts.at(b, { x: end[0], z: end[1] }, () => { pedestal(b, { w: 0.42, h: 1.05, stone }); b.at(0, 1.05, 0, () => urn(b, { h: 0.7, stone })); });
      }
    }
  });
}
