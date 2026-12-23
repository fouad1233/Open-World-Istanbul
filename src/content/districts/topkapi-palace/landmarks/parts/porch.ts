import type { ModelBuilderApi } from '@contracts';
import { arcade, lantern, type Parts } from '@kit/ottoman/index.ts';

/** Colonnade under a wide painted eave, the typical front of the inner courts. */
export interface PorchOptions {
  length: number;
  /** From the columns to the wall behind. */
  depth: number;
  bays: number;
  columnH?: number;
  /** Top of the arches. */
  top?: number;
  /** Overhang of the eave in front of the columns. */
  out?: number;
  /** How much higher the lead roof ends at the wall. */
  rise?: number;
  colors?: readonly [string, string];
}

/** Columns stand on z = 0 and look to -Z, the wall is at z = depth. */
export function porch(b: ModelBuilderApi, parts: Parts, o: PorchOptions): void {
  const { length: L, depth, bays, columnH = 3.4, out = 1.7, rise = 1.2 } = o, top = o.top ?? columnH + 2, X = L / 2 + 0.5, lip = top - 0.42, back = top + rise;
  arcade(b, { bays, bay: L / bays, columnH, top, depth: 0.5, stone: 'limestone-pale', colors: o.colors ?? ['#e9e1cf', '#a5604a'], capital: 'lozenge' }, parts);
  b.mat('lead').quad([X, lip + 0.24, -out], [-X, lip + 0.24, -out], [-X, back, depth], [X, back, depth]);
  b.mat('wood-painted', '#b98f4d').quad([X, top - 0.02, depth], [-X, top - 0.02, depth], [-X, lip, -out], [X, lip, -out]).box(2 * X, 0.24, 0.08, { y: lip, z: -out + 0.02 });
  for (const s of [1, -1]) b.polygon(s > 0 ? [[X, lip, -out], [X, lip + 0.24, -out], [X, back, depth], [X, top - 0.02, depth]] : [[-X, top - 0.02, depth], [-X, back, depth], [-X, lip + 0.24, -out], [-X, lip, -out]]);
  if (!b.detail) return;
  // Red and green fields of the painted ceiling.
  for (let i = 0; i < bays * 2; i++) {
    const x = ((i + 0.5) / (bays * 2) - 0.5) * L, w = L / bays / 2 - 0.35;
    b.mat('wood-painted', i % 2 ? '#8c342b' : '#2f6052').quad([x + w / 2, top - 0.06, depth - 0.4], [x - w / 2, top - 0.06, depth - 0.4], [x - w / 2, top - 0.1, 0.5], [x + w / 2, top - 0.1, 0.5]);
  }
  for (let i = 1; i < bays; i += 3) lantern(b, ((i + 0.5) / bays - 0.5) * L, columnH - 0.3, depth / 2, top);
}
