import type { ModelBuilderApi, Vec2 } from '@contracts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { classicColumn, ORDERS, type Order } from './columns.ts';
import { entablature, pediment, stoneBalustrade } from './entablature.ts';
import { lay, MASONRY, type Masonry } from './stone.ts';

/** Evenly spaced positions from +x to -x with both ends used. */
export const stations = (count: number, length: number): number[] => Array.from({ length: count }, (_, i) => (count > 1 ? length / 2 - (i * length) / (count - 1) : 0));

export interface PorticoOptions {
  /** Width over the outer columns. */
  w: number;
  d: number;
  /** Columns along the front. */
  columns: number;
  /** Height of the columns. */
  h: number;
  /** Height of the floor above the ground, on a solid base. */
  floor?: number;
  entablature?: number;
  /** `temple` triangular pediment, `terrace` balustrade around a flat roof, `none`. */
  gable?: 'temple' | 'terrace' | 'none';
  order?: Order;
  fluted?: boolean;
  /** Coupled columns at the ends. */
  coupled?: boolean;
  stone?: Masonry;
}

/** Columned porch with entablature and pediment or terrace; columns stand along the front edge at z = 0, the wall is at z = d. */
export function templePortico(b: ModelBuilderApi, o: PorticoOptions, shared?: Parts): void {
  const stone = o.stone ?? MASONRY.dolmabahce, order = o.order ?? 'corinthian', r = Math.min(0.62, o.h / ORDERS[order].height / 2), floor = o.floor ?? 0, eh = o.entablature ?? o.h * 0.2, half = o.w / 2, e = r * 1.4;
  withParts(b, shared, (parts) => {
    if (floor > 0) lay(b, stone.trim).box(o.w + e * 2 + 0.3, floor, o.d + e, { z: (o.d - e) / 2, skip: 'bk' }).collideBox(o.w + e * 2 + 0.3, floor, o.d + e, { z: (o.d - e) / 2 });
    const xs = stations(o.columns, o.w), extra = o.coupled ? [half - r * 3.4, -half + r * 3.4] : [];
    const key = `column${order}${o.h.toFixed(2)}${stone.shaft.tint}${o.fluted ?? ''}`;
    for (const x of [...xs, ...extra]) parts.add(key, { x, y: floor, z: 0 }, () => classicColumn(b, { h: o.h, r, order, fluted: o.fluted, shaft: stone.shaft, trim: stone.trim }));
    // Half columns answer on the wall when the porch is deep.
    if (b.detail && o.d > 2) for (const x of [half, -half]) parts.add(`answer${key}`, { x, y: floor, z: o.d }, () => classicColumn(b, { h: o.h, r, order, engaged: true, shaft: stone.shaft, trim: stone.trim }));
    const plan: Vec2[] = [[half + e, o.d], [half + e, -e], [-half - e, -e], [-half - e, o.d]];
    b.at(0, floor + o.h, 0, () => {
      lay(b, stone.trim).box(o.w + e * 2, eh, o.d + e, { z: (o.d - e) / 2, skip: 'k' });
      entablature(b, { plan, closed: false, h: eh, dentils: true, stone: stone.trim });
      if (o.gable === 'terrace') parts.at(b, { x: 0, y: eh, z: 0 }, () => stoneBalustrade(b, { path: [[half, o.d], [half, 0], [-half, 0], [-half, o.d]], h: 1, bay: Math.max(2, o.w / (o.columns - 1)), stone: stone.trim }, parts));
      else if (o.gable !== 'none') {
        const g = o.w + e * 2 + eh * 0.8;
        b.at(0, eh, -e - eh * 0.1, () => pediment(b, { w: g, depth: o.d + e, relief: true, stone: stone.trim, wall: stone.trim }));
      }
    });
    if (b.lod < 2) b.light([0, floor + o.h * 0.75, o.d * 0.5], { color: '#ffd7a0', intensity: 160, range: 14, when: 'night' });
  });
}

/** Straight row of columns with entablature and balustrade: screens in gardens and courts. Centred, columns on z = 0. */
export function colonnade(b: ModelBuilderApi, o: { length: number; columns: number; h: number; order?: Order; balustrade?: boolean; stone?: Masonry }, shared?: Parts): void {
  const stone = o.stone ?? MASONRY.dolmabahce, order = o.order ?? 'ionic', r = o.h / ORDERS[order].height / 2, eh = o.h * 0.2, e = r * 1.35;
  withParts(b, shared, (parts) => {
    for (const x of stations(o.columns, o.length)) parts.add(`column${order}${o.h}${stone.shaft.tint}`, { x, z: 0 }, () => classicColumn(b, { h: o.h, order, shaft: stone.shaft, trim: stone.trim }));
    const l = o.length + e * 2;
    b.at(0, o.h, 0, () => {
      lay(b, stone.trim).box(l, eh, e * 2);
      entablature(b, { plan: [[l / 2, -e], [-l / 2, -e], [-l / 2, e], [l / 2, e]], h: eh, stone: stone.trim });
      if (o.balustrade) parts.at(b, { x: 0, y: eh, z: 0 }, () => stoneBalustrade(b, { length: o.length, h: 0.9, bay: o.length / (o.columns - 1), stone: stone.trim }, parts));
    });
  });
}
