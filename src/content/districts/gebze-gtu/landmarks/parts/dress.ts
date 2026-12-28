/** Facades of the campus: functions that dress a stretch of wall from the ground to the edge of the roof. */
import { evenly, type Front, type Skin, type Span } from './front.ts';

export type Dress = (f: Front) => void;

export const DARK_FRAME: Skin = ['metal-painted', '#30363b'];
export const WHITE_FRAME: Skin = ['metal-painted', '#e9e9e4'];
/** Glass by day; every piece is lit or dark by itself at night. */
const PANE = 'window';

/** Closed wall; `lines` are thin joints or bands `[y, height, skin]`. */
export const plain = (wall: Skin, lines: readonly (readonly [number, number, Skin])[] = []): Dress => (f) => {
  f.skin(wall).rect(0, 0, f.w, f.h);
  if (f.b.lod < 2) for (const [y, h, skin] of lines) f.skin(skin).block(0, y, f.w, y + h, 0.03);
};

export interface Glazing {
  /** Panes across and up in one piece of glass. */
  grid?: readonly [number, number];
  frame?: Skin;
  /** Width of the bars. */
  bar?: number;
  /** Colour of the glass by day. */
  tint?: string;
}

/** Glass with bars, `depth` behind the wall. Flat and without bars from LOD 1 on. */
export function glaze(f: Front, u0: number, y0: number, u1: number, y1: number, depth: number, { grid = [2, 1], frame = DARK_FRAME, bar = 0.06, tint }: Glazing = {}): void {
  const d = f.b.lod === 0 ? -depth : 0.03;
  f.b.mat(PANE, tint);
  f.rect(u0, y0, u1, y1, d);
  if (!f.b.detail) return;
  f.skin(frame);
  const [nx, ny] = grid, out = d + 0.07;
  for (let i = 0; i <= nx; i++) {
    const u = Math.min(Math.max(u0 + ((u1 - u0) * i) / nx, u0 + bar / 2), u1 - bar / 2);
    f.block(u - bar / 2, y0, u + bar / 2, y1, out, d, false);
  }
  for (let i = 0; i <= ny; i++) {
    const y = Math.min(Math.max(y0 + ((y1 - y0) * i) / ny, y0 + bar / 2), y1 - bar / 2);
    f.rect(u0, y - bar / 2, u1, y + bar / 2, out - 0.01);
  }
}

export interface Punched {
  wall: Skin;
  /** Size of one window and height of its sill above the floor. */
  size: readonly [w: number, h: number];
  sill: number;
  /** Distance of the bays. */
  every: number;
  /** Windows side by side in one bay, `gap` metres between them. */
  group?: number;
  gap?: number;
  /** Closed wall at both ends. */
  margin?: number;
  /** Raised frame around every window. */
  surround?: Skin;
  /** Bands across the wall at every floor. */
  bands?: Skin;
  plinth?: readonly [number, Skin];
  glazing?: Glazing;
  /** Floors without windows, counted from the ground. */
  skip?: readonly number[];
}

/** Plastered wall with single windows. */
export const punched = (o: Punched): Dress => (f) => {
  const { size: [w, h], sill, group = 1, gap = 0.4, margin = 0.6 } = o, floors = f.levels.length - 1;
  const n = Math.max(0, Math.round((f.w - margin * 2) / o.every)), wide = group * w + (group - 1) * gap;
  const fits = n > 0 && (f.w - margin * 2) / n > wide + 0.2;
  const cols: Span[] = fits ? evenly(margin, f.w - margin, n, wide).flatMap(([a]) => Array.from({ length: group }, (_, k) => [a + k * (w + gap), a + k * (w + gap) + w] as const)) : [];
  const rows: Span[] = f.levels.slice(0, floors).map((y) => [y + sill, y + sill + h] as const).filter((_, i) => !o.skip?.includes(i));
  f.skin(o.wall).sheet(0, f.h, cols, rows, 0.2);
  if (f.b.lod === 2) {
    if (cols.length) for (const [y0, y1] of rows) {
      const share = (cols.length * w) / (cols.at(-1)![1] - cols[0]![0]);
      f.b.mat(PANE);
      f.rect(cols[0]![0], y0 + (h * (1 - share)) / 2, cols.at(-1)![1], y1 - (h * (1 - share)) / 2, 0.05);
    }
  } else {
    for (const [y0, y1] of rows) for (const [u0, u1] of cols) {
      if (o.surround) {
        if (f.b.detail) f.skin(o.surround).frame(u0, y0, u1, y1, 0.16, 0.05);
        else f.skin(o.surround).rect(u0 - 0.16, y0 - 0.16, u1 + 0.16, y1 + 0.16, 0.015);
      }
      glaze(f, u0, y0, u1, y1, 0.2, o.glazing);
    }
    if (o.bands) for (const y of f.levels.slice(1)) f.skin(o.bands).block(0, y - 0.09, f.w, y + 0.09, 0.03);
  }
  if (o.plinth) f.skin(o.plinth[1]).block(0, 0, f.w, o.plinth[0], 0.06);
};

export interface Bays {
  wall: Skin;
  /** Width of one bay of glass from pier to pier, and of the piers between them. */
  every: number;
  pier: number;
  piers?: Skin;
  /** How far the piers stand out of the glass. */
  deep?: number;
  margin?: number;
  /** Foot and head of the glass; default from the first floor level to 0.5 m under the roof. */
  from?: number;
  to?: number;
  /** Strip in front of the edge of every floor; `none` when the glass runs through. */
  slab?: number;
  slabs?: Skin;
  /** Frame of width around the whole field. */
  border?: readonly [number, Skin];
  glazing?: Glazing;
}

/** Large sheets of glass between piers over all floors. */
export const bays = (o: Bays): Dress => (f) => {
  const { margin = 0, slab = 0.7, piers = o.wall, border } = o, deep = f.b.lod === 2 ? 0 : (o.deep ?? 0.45);
  const y0 = o.from ?? f.levels[0]!, y1 = o.to ?? f.levels.at(-1)! - 0.5, [l, r] = [margin, f.w - margin];
  const n = Math.max(1, Math.round((r - l) / o.every)), step = (r - l) / n;
  f.skin(o.wall);
  f.rect(0, 0, l, f.h).rect(r, 0, f.w, f.h).rect(l, 0, r, y0).rect(l, y1, r, f.h);
  if (f.b.lod < 2) f.reveal(l, y0, r, y1, deep);
  const cuts = [y0, ...f.levels.filter((y) => y > y0 + 0.6 && y < y1 - 0.6), y1];
  for (let i = 0; i < n; i++) {
    const a = l + step * i, b = a + step;
    if (f.b.lod === 2) {
      if (i === 0) f.b.mat(PANE), f.rect(l, y0, r, y1, 0.03);
      continue;
    }
    for (let k = 1; k < cuts.length; k++) sheetOfGlass(f, a, cuts[k - 1]!, b, cuts[k]!, deep, o.glazing);
  }
  if (slab > 0) for (const y of cuts.slice(1, -1)) f.skin(o.slabs ?? piers).block(l, y - slab / 2, r, y + slab / 2, f.b.lod === 2 ? 0.05 : -deep * 0.35, f.b.lod === 2 ? 0 : -deep);
  if (o.pier > 0) {
    f.skin(piers);
    const thin = f.b.lod === 2 ? Math.min(n, 9) : n, gap = (r - l) / thin;
    for (let i = margin > 0 ? 0 : 0; i <= thin; i++) {
      const u = l + gap * i, [a, b] = [Math.max(l, u - o.pier / 2), Math.min(r, u + o.pier / 2)];
      f.block(a, y0, b, y1, f.b.lod === 2 ? 0.08 : 0, f.b.lod === 2 ? 0 : -deep, false);
    }
  }
  if (border) f.skin(border[1]).frame(l, y0, r, y1, border[0], 0.08);
};

/** Glass at LOD 0 with bars, plain at LOD 1; both lie `deep` behind the wall. */
function sheetOfGlass(f: Front, u0: number, y0: number, u1: number, y1: number, deep: number, glazing?: Glazing): void {
  if (f.b.detail) return glaze(f, u0, y0, u1, y1, deep, glazing);
  f.b.mat(PANE, glazing?.tint);
  f.rect(u0, y0, u1, y1, -deep);
}

/** Splits a wall from left to right. A width of 0 takes an equal share of what is left. */
export const fields = (...list: readonly (readonly [number, Dress])[]): Dress => (f) => {
  const fixed = list.reduce((s, [w]) => s + w, 0), rest = Math.max(0, f.w - fixed) / Math.max(1, list.filter(([w]) => w === 0).length);
  let u = 0;
  for (const [w, dress] of list) {
    const wide = Math.min(w || rest, f.w - u);
    if (wide > 0.05) dress(f.part(u, u + wide));
    u += wide;
  }
};

/** Draws the second dress on top of the first: signs, canopies, frames. */
export const over = (...list: readonly Dress[]): Dress => (f) => list.forEach((d) => d(f));
