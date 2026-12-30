/** Rendered walls in panels, with thin lines at the floors and square windows in pairs: the faces of the computer engineering building. */
import type { Dress } from './dress.ts';
import type { Front, Skin, Span } from './front.ts';

export const PANEL: Skin = ['stucco-white', '#f1efea'], LINE: Skin = ['plaster', '#86605a'], JOINT: Skin = ['plaster', '#bdbab3'];
export const LIGHT_FRAME: Skin = ['metal-painted', '#e6e9e8'], BRICK_PANEL: Skin = ['brick', '#9b5a45'];
/** Glass before blinds is pale, glass before a dark room is not. */
export const PALE = '#a8c6c4', DEEP = '#465e58';
const SIDE = 0.875;

export interface Panels {
  /** Middles of the windows along the wall; a number of pairs instead spreads them evenly. */
  at: readonly number[] | number;
  /** Foot and head of the windows, floor by floor from the ground. */
  rows: readonly Span[];
  /** Heights of the lines. */
  lines: readonly number[];
  /** Brick under the windows of the ground floor. */
  brick?: Span;
  /** Windows left out: `[column, row]`. */
  blind?: (column: number, row: number) => boolean;
}

/** Pairs of windows: 2.5 m from middle to middle inside a pair, the pairs at even distances. */
export function pairs(w: number, n: number): number[] {
  const step = Math.min(5.5, w / n), first = (w - step * (n - 1)) / 2;
  return Array.from({ length: n }, (_, i) => [first + step * i - 1.25, first + step * i + 1.25]).flat();
}

/** One square window of four panes in its hole. */
function window4(f: Front, u0: number, y0: number, u1: number, y1: number, glass: string): void {
  const d = f.b.lod === 0 ? -0.2 : 0.03, um = (u0 + u1) / 2, ym = y0 + (y1 - y0) * 0.5;
  f.b.mat('window', glass);
  f.rect(u0, y0, u1, y1, d);
  f.skin(LIGHT_FRAME);
  if (!f.b.detail) {
    if (f.b.lod === 1) f.rect(um - 0.06, y0, um + 0.06, y1, d + 0.03).rect(u0, ym - 0.06, u1, ym + 0.06, d + 0.03);
    return;
  }
  for (const [a, e] of [[u0, u0 + 0.06], [um - 0.045, um + 0.045], [u1 - 0.06, u1]] as const) f.block(a, y0, e, y1, d + 0.06, d, false);
  for (const [a, e] of [[y0, y0 + 0.06], [ym - 0.045, ym + 0.045], [y1 - 0.06, y1]] as const) f.rect(u0, a, u1, e, d + 0.065);
  // Board of the sill with its shadow.
  f.skin(PANEL).block(u0 - 0.04, y0 - 0.09, u1 + 0.04, y0, 0.035);
}

export const panels = (o: Panels): Dress => (f) => {
  const { b, w, h } = f, at = typeof o.at === 'number' ? pairs(w, o.at) : o.at, cols = at.map((u): Span => [u - SIDE, u + SIDE]);
  f.skin(PANEL);
  if (!o.blind || b.lod > 0) f.sheet(0, h, cols, o.rows, 0.2);
  else {
    let low = 0;
    o.rows.forEach((row, r) => {
      const top = r === o.rows.length - 1 ? h : (row[1] + o.rows[r + 1]![0]) / 2;
      f.sheet(low, top, cols.filter((_, c) => !o.blind!(c, r)), [row], 0.2);
      low = top;
    });
  }
  if (b.lod === 2) {
    if (cols.length) for (const [y0, y1] of o.rows) f.b.mat('window'), f.rect(cols[0]![0], y0 + 0.4, cols.at(-1)![1], y1 - 0.3, 0.05);
    return;
  }
  o.rows.forEach(([y0, y1], r) => cols.forEach(([u0, u1], c) => {
    if (o.blind?.(c, r)) return;
    window4(f, u0, y0, u1, y1, r ? PALE : DEEP);
    if (!r && o.brick) f.skin(BRICK_PANEL).rect(u0, o.brick[0], u1, o.brick[1], b.detail ? 0.004 : 0.02);
  }));
  for (const y of o.lines) f.skin(LINE).block(0, y - 0.055, w, y + 0.055, 0.02);
  if (!b.detail) return;
  // Joints half a metre over and under every line, and upright ones between the pairs and at the corners.
  f.skin(JOINT);
  for (const y of o.lines) for (const s of [-0.5, 0.52]) if (y + s < h - 0.3) f.rect(0, y + s - 0.006, w, y + s + 0.006, 0.003);
  for (let i = 1; i < at.length - 1; i += 2) f.rect((at[i]! + at[i + 1]!) / 2 - 0.006, 0.2, (at[i]! + at[i + 1]!) / 2 + 0.006, h, 0.003);
};
