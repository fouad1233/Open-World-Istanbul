import type { ModelBuilderApi, Vec2 } from '@contracts';
import { ringLoft } from '../ottoman/shapes.ts';
import { bar } from '../houses/shapes.ts';
import { lay, MASONRY, turned, type Stone } from './stone.ts';

/** Orders of columns; `moorish` is the slender 19th-century type of Çırağan. */
export type Order = 'tuscan' | 'doric' | 'ionic' | 'corinthian' | 'composite' | 'moorish';

/** Classical proportions, in lower diameters: height of the whole column, of its base and of its capital. */
export const ORDERS: Readonly<Record<Order, { height: number; base: number; capital: number }>> = {
  tuscan: { height: 7, base: 0.5, capital: 0.5 }, doric: { height: 8, base: 0.5, capital: 0.55 }, ionic: { height: 9, base: 0.5, capital: 0.62 },
  corinthian: { height: 10, base: 0.5, capital: 1.15 }, composite: { height: 10, base: 0.5, capital: 1.15 }, moorish: { height: 11, base: 0.55, capital: 1.35 },
};

/** Lower third straight, then the curve of Vignola up to 5/6 of the lower radius: `[radius, height]` from 0 to `h`. */
export function shaftProfile(r: number, h: number, steps = 5): Vec2[] {
  const slim = Math.acos(5 / 6);
  return [[r, 0], ...Array.from({ length: steps }, (_, i): Vec2 => [r * Math.cos((slim * i) / (steps - 1)), h * (1 / 3 + (2 / 3) * (i / (steps - 1)))])];
}

export interface ClassicColumnOptions {
  /** Height with base and capital. */
  h: number;
  order?: Order;
  /** Lower radius; follows from the order when left out. */
  r?: number;
  shaft?: Stone;
  trim?: Stone;
  fluted?: boolean;
  /** Half column against a wall on z = 0. */
  engaged?: boolean;
  /** Fewer sides, for columns high up or far from the paths. */
  slight?: boolean;
}

/** Column of any classical order with base, entasis and carved capital. */
export function classicColumn(b: ModelBuilderApi, o: ClassicColumnOptions): void {
  const order = o.order ?? 'corinthian', p = ORDERS[order], r = o.r ?? o.h / p.height / 2;
  const base = p.base * 2 * r, cap = p.capital * 2 * r, half = o.engaged ?? false, top = o.h - cap;
  const shaft = o.shaft ?? MASONRY.dolmabahce.shaft, trim = o.trim ?? MASONRY.dolmabahce.trim;
  if (!half) b.collideCylinder(r * 1.3, o.h);
  if (b.lod === 2) return;
  if (b.lod === 1) return void turned(lay(b, shaft), [[1, 0], [0.84, top / o.h], [1.3, 1]], r, o.h, 8, 0, half);
  const sides = Math.round((o.slight ? 8 : 14) * (half && !o.slight ? 1 : 1)), n = half ? Math.max(5, Math.round(sides / 2)) : sides;
  const plinth = r * 2.7;
  lay(b, trim).box(plinth, base * 0.32, half ? plinth / 2 : plinth, { z: half ? -plinth / 4 : 0, skip: half ? 'bk' : 'b' });
  turned(b, o.slight ? [[1.32, 0.32], [1.05, 1]] : [[1.3, 0.32], [1.34, 0.45], [1.28, 0.58], [1.1, 0.64], [1.18, 0.8], [1.02, 0.94], [1, 1]], r, base, n, 0, half);
  lay(b, shaft);
  const profile = shaftProfile(r, top - base, o.slight ? 3 : 5);
  if (o.fluted && !half && !o.slight) {
    const flutes = 18;
    ringLoft(b, flutes * 2, profile.map(([R, y]) => ({ y: base + y, r: (a: number) => R * (1 - 0.075 * (0.5 - 0.5 * Math.cos((a - Math.PI / 2 - Math.PI / flutes / 2) * flutes))) })));
  } else b.lathe(profile.map(([R, y]): Vec2 => [R, y + base]), { segments: n, caps: false, ...(half ? { start: 0, sweep: Math.PI } : {}) });
  lay(b, trim);
  b.at(0, top, 0, () => capital(b, order, r * 0.84, cap, n, half, o.slight ?? false));
}

/** Capital on a neck of radius `r`, `h` high. */
function capital(b: ModelBuilderApi, order: Order, r: number, h: number, sides: number, half: boolean, slight: boolean): void {
  const abacus = (w: number, y: number, t: number): void => void b.box(w, t, half ? w / 2 : w, { y, z: half ? -w / 4 : 0, skip: half ? 'k' : '' });
  if (order === 'tuscan' || order === 'doric') {
    turned(b, [[1, 0], [1.12, 0.06], [1.02, 0.14], [1.02, 0.36], [1.42, 0.66]], r, h, sides, 0, half);
    return abacus(r * 3.1, h * 0.66, h * 0.34);
  }
  if (order === 'moorish') {
    // Necking ring, tall fluted bell and a cube with cut corners.
    turned(b, [[1, 0], [1.2, 0.04], [1, 0.1], [0.98, 0.22], [1.15, 0.45], [1.5, 0.62]], r, h, half ? 4 : 8, 0, half);
    b.box(r * 2.5, h * 0.26, half ? r * 1.25 : r * 2.5, { y: h * 0.6, z: half ? -r * 0.62 : 0, taper: 1.2, skip: half ? 'k' : '' });
    return abacus(r * 3.4, h * 0.86, h * 0.14);
  }
  if (order === 'ionic') {
    turned(b, [[1, 0], [1.12, 0.1], [1.02, 0.2], [1.36, 0.55]], r, h, sides, 0, half);
    const R = h * 0.36, long = r * (half ? 1.35 : 2.5);
    for (const s of [1, -1]) b.at({ x: s * r * 1.32, y: h * 0.42, z: half ? 0 : long / 2, rx: -Math.PI / 2 }, () => {
      b.cylinder(R, long, { segments: 10 });
      if (!slight) b.cylinder(R * 0.45, long + 0.05 * r * (half ? 1 : 2), { segments: 6 });
    });
    b.box(r * 2.7, h * 0.24, half ? r * 1.25 : r * 2.4, { y: h * 0.55, z: half ? -r * 0.62 : 0, skip: half ? 'k' : '' });
    return abacus(r * 3, h * 0.8, h * 0.2);
  }
  // Acanthus bell: two rows of curling leaves, corner scrolls, abacus.
  turned(b, [[1, 0], [1.1, 0.03], [0.98, 0.07], [1.02, 0.55], [1.45, 0.86]], r, h, half ? 5 : 8, 0, half);
  const rows: ReadonlyArray<readonly [number, number, number]> = slight ? [[0.5, 0.62, 0]] : [[0.46, 0.4, 0], [0.42, 0.72, 0.5]];
  for (const [w, top, shift] of rows) {
    const n = half ? 4 : 8, sweep = half ? { start: (Math.PI * (0.5 + shift * 0.6)) / n + 0.1, sweep: Math.PI * 0.8 } : { start: Math.PI / 2 + (shift * Math.PI * 2) / n };
    b.ring(n, r * 1.0, () => {
      const [y1, y2] = [h * top * 0.72, h * top];
      b.quad([w * r, h * 0.06, 0], [-w * r, h * 0.06, 0], [-w * r, y1, -r * 0.2], [w * r, y1, -r * 0.2]);
      b.quad([w * r, y1, -r * 0.2], [-w * r, y1, -r * 0.2], [-w * r * 0.6, y2, -r * 0.5], [w * r * 0.6, y2, -r * 0.5]);
      b.quad([w * r * 0.4, y2 - h * 0.09, -r * 0.62], [-w * r * 0.4, y2 - h * 0.09, -r * 0.62], [-w * r * 0.6, y2, -r * 0.5], [w * r * 0.6, y2, -r * 0.5]);
    }, sweep);
  }
  const big = order === 'composite' ? 0.17 : 0.11;
  for (const sx of [1, -1]) for (const sz of half ? [-1] : [1, -1]) b.at({ x: sx * r * 1.18, y: h * 0.78, z: sz * r * 1.18, ry: (sx * sz * Math.PI) / 4, rx: 0 }, () => {
    b.at({ x: -r * 0.13, rz: -Math.PI / 2 }, () => b.cylinder(h * big, r * 0.26, { segments: 6 }));
  });
  abacus(r * 3.05, h * 0.88, h * 0.12);
}

/** Flat pilaster with base and capital on a wall at z = 0. */
export function orderPilaster(b: ModelBuilderApi, o: { h: number; w?: number; out?: number; order?: Order; stone?: Stone; panel?: boolean }): void {
  if (b.lod === 2) return;
  const order = o.order ?? 'corinthian', w = o.w ?? (o.h / ORDERS[order].height) * 1.05, t = o.out ?? w * 0.22, cap = w * ORDERS[order].capital * 0.95;
  lay(b, o.stone ?? MASONRY.dolmabahce.trim);
  if (b.lod === 1) return void bar(b, 0, 0, -t / 2, w, o.h, t, 'kb');
  bar(b, 0, 0, -t * 0.65, w * 1.25, w * 0.28, t * 1.3, 'kb');
  bar(b, 0, w * 0.28, -t * 0.57, w * 1.12, w * 0.16, t * 1.14, 'kb');
  bar(b, 0, w * 0.44, -t / 2, w, o.h - cap - w * 0.44, t, 'kbt');
  if (o.panel) {
    const [y0, y1] = [w * 0.9, o.h - cap - w * 0.4], e = w * 0.2, z = -t - 0.03;
    for (const s of [1, -1]) b.box(0.05, y1 - y0, 0.03, { x: s * (w / 2 - e), y: y0, z: z + 0.015, skip: 'ktb' });
    for (const y of [y0, y1]) b.box(w - e * 2 + 0.05, 0.05, 0.03, { y, z: z + 0.015, skip: 'k' });
  }
  b.at(0, o.h - cap, 0, () => {
    if (order === 'corinthian' || order === 'composite') {
      b.box(w, cap * 0.88, t, { z: -t / 2, taper: [1.24, 1.5], skip: 'kbt' });
      for (const [n, top, k] of [[3, 0.42, 0.28], [2, 0.74, 0.32]] as const) for (let i = 0; i < n; i++) {
        const x = ((i + 0.5) / n - 0.5) * w * (n === 3 ? 1 : 0.9), z = -t * 1.08, y = cap * top;
        b.quad([x + w * k * 0.5, 0.02, z + 0.01], [x - w * k * 0.5, 0.02, z + 0.01], [x - w * k * 0.4, y, z - w * 0.14], [x + w * k * 0.4, y, z - w * 0.14]);
        b.quad([x + w * k * 0.2, y - cap * 0.1, z - w * 0.2], [x - w * k * 0.2, y - cap * 0.1, z - w * 0.2], [x - w * k * 0.4, y, z - w * 0.14], [x + w * k * 0.4, y, z - w * 0.14]);
      }
      for (const s of [1, -1]) b.box(w * 0.2, cap * 0.2, t * 1.7, { x: s * w * 0.55, y: cap * 0.68, z: -t * 0.85, skip: 'k' });
    } else {
      bar(b, 0, 0, -t * 0.6, w * 1.08, cap * 0.16, t * 1.2, 'k');
      b.box(w, cap * 0.7, t, { y: cap * 0.16, z: -t / 2, taper: [1.2, 1.5], skip: 'kbt' });
      if (order === 'ionic') for (const s of [1, -1]) b.at({ x: s * w * 0.52, y: cap * 0.45, z: 0, rx: -Math.PI / 2 }, () => b.cylinder(cap * 0.32, t * 1.6, { segments: 8 }));
    }
    bar(b, 0, cap * 0.86, -t * 0.85, w * 1.38, cap * 0.14, t * 1.7);
  });
}

/** Square pedestal under columns and urns, with base and cap mouldings. */
export function pedestal(b: ModelBuilderApi, o: { w: number; h: number; d?: number; stone?: Stone }): void {
  const d = o.d ?? o.w;
  lay(b, o.stone ?? MASONRY.dolmabahce.trim);
  if (b.lod > 0) return void b.box(o.w, o.h, d, { skip: 'b' });
  b.box(o.w * 1.12, o.h * 0.16, d + o.w * 0.12, { skip: 'b' }).box(o.w, o.h * 0.72, d, { y: o.h * 0.16, skip: 'tb' }).box(o.w * 1.16, o.h * 0.12, d + o.w * 0.16, { y: o.h * 0.88 });
}
