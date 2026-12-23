import type { ModelBuilderApi } from '@contracts';
import { material } from '../materials/table.ts';
import { belt, patch, Sheet, upright, type Face, type Shell } from './shell.ts';

/** Upright strips in front of the glass: mullions, fins, piers. */
export interface Uprights {
  /** One strip after this many panes. */
  every: number;
  w: number;
  /** Distance the strip stands out. */
  d: number;
  mat: string;
  tint?: string;
}

/** Belts around the house at every floor: slab edges, parapets, sun shades. */
export interface Belts {
  h: number;
  d: number;
  /** Foot of the belt above the floor level. */
  y?: number;
  mat: string;
  tint?: string;
}

export interface Balconies {
  depth: number;
  /** Panes with a balcony, then panes without one, along a face; [1, 0] = all the way. */
  rhythm: readonly [on: number, off: number];
  /** Every second floor moves on by half a rhythm. */
  stagger?: boolean;
  rail: 'glass' | 'solid' | 'bars';
  mat?: string;
  tint?: string;
}

export interface FacadeSpec {
  /** Width of one glass unit. */
  pane: number;
  /** Colour of the glass. */
  glass: string;
  /** Height of the closed strip at every slab; 0 when a belt covers it. */
  sill: number;
  sillTint?: string;
  uprights?: Uprights;
  belts?: Belts;
  balconies?: Balconies;
  /** Second glass skin this far in front of the first. */
  veil?: number;
  /** Panes that belong to one room and are lit together: least and most. */
  rooms: readonly [number, number];
  /** No windows at all: a wall of this material. */
  closed?: { mat: string; tint?: string };
  /** Share of rooms with light in the evening, 0..0.4. */
  night: number;
}

const ALU = '#c3c9cd', DARK = '#3a4248';

/** Ready-made facades; change single values with `facade: { ...FACADES.fins, glass: '#456' }`. */
export const FACADES = {
  /** Smooth unitised glass with thin mullions: most towers of Levent and Maslak. */
  unitised: { pane: 1.5, glass: '#788f9c', sill: 0.9, uprights: { every: 1, w: 0.06, d: 0.09, mat: 'metal-painted', tint: DARK }, rooms: [2, 9], night: 0.3 },
  /** Ribbons of glass between metal parapets that run around the house. */
  bands: { pane: 1.5, glass: '#647b88', sill: 0, belts: { h: 1.25, d: 0.22, mat: 'metal-painted', tint: '#b9c1c6' }, uprights: { every: 1, w: 0.06, d: 0.05, mat: 'metal-painted', tint: DARK }, rooms: [2, 8], night: 0.3 },
  /** Deep bright fins from the ground to the top. */
  fins: { pane: 1.5, glass: '#5b7584', sill: 0.7, uprights: { every: 1, w: 0.12, d: 0.45, mat: 'metal-painted', tint: ALU }, belts: { h: 0.18, d: 0.12, mat: 'metal-painted', tint: DARK }, rooms: [2, 8], night: 0.3 },
  /** Clear glass skin with a winter garden behind it and a gangway at every slab. */
  double: { pane: 1.5, glass: '#86999f', sill: 0.5, veil: 1.1, belts: { h: 0.35, d: 1.05, mat: 'metal-painted', tint: '#d5d9da' }, rooms: [2, 5], night: 0.34 },
  /** Stone piers and lintels around deep windows. */
  grid: { pane: 1.5, glass: '#4d6673', sill: 0, uprights: { every: 2, w: 0.7, d: 0.4, mat: 'travertine', tint: '#d8cdb8' }, belts: { h: 0.8, d: 0.4, mat: 'travertine', tint: '#d8cdb8' }, rooms: [2, 2], night: 0.34 },
  /** Broad pale stone stripes with dark glass between them, from the ground to the top: bank towers of the 1990s in Levent. */
  stripes: { pane: 1.5, glass: '#4a5a63', sill: 0.8, uprights: { every: 3, w: 1.3, d: 0.32, mat: 'granite', tint: '#c4c2bb' }, rooms: [1, 3], night: 0.3 },
  /** Residence tower: floor-high glass and long balconies with glass railings. */
  residence: { pane: 1.6, glass: '#5e7785', sill: 0, belts: { h: 0.45, d: 0.25, mat: 'stucco-white', tint: '#e8e6e0' }, uprights: { every: 4, w: 0.5, d: 0.25, mat: 'stucco-white', tint: '#e8e6e0' }, balconies: { depth: 1.7, rhythm: [4, 4], rail: 'glass', mat: 'stucco-white', tint: '#e8e6e0' }, rooms: [2, 4], night: 0.36 },
  /** Plastered wall with single windows: hotels, hospitals, dormitories. */
  punched: { pane: 1.7, glass: '#445763', sill: 0, uprights: { every: 1, w: 0.75, d: 0.18, mat: 'plaster', tint: '#e4dfd3' }, belts: { h: 1.45, d: 0.18, mat: 'plaster', tint: '#e4dfd3' }, rooms: [1, 1], night: 0.36 },
  /** Office block of the 1970s: mosaic parapets and close concrete ribs. */
  ribs: { pane: 1.2, glass: '#46565d', sill: 0, belts: { h: 1.3, d: 0.16, mat: 'facade-mosaic', tint: '#b9b7a6' }, uprights: { every: 1, w: 0.2, d: 0.42, mat: 'concrete', tint: '#cbc6b8' }, rooms: [2, 5], night: 0.24 },
  /** Wall without windows: gables of slabs, stair towers, department stores. */
  blank: { pane: 1.5, glass: '#445763', sill: 0, closed: { mat: 'plaster', tint: '#dcd7ca' }, rooms: [1, 1], night: 0 },
} as const satisfies Record<string, FacadeSpec>;

export type FacadeName = keyof typeof FACADES;
export type Facade = FacadeName | FacadeSpec;

/** The values behind the name of a facade. */
export const facadeOf = (f: Facade): FacadeSpec => (typeof f === 'string' ? FACADES[f] : f);

export interface Floor {
  y0: number;
  y1: number;
}

/** Metres per repeat of the glazing texture: four panes of 1.5 m, two storeys of 3 m, the lowest quarter of each is a dark sill. */
const PANE = 1.5, STOREY = 3, SILL = 0.75;
/** The sill of the texture never lights up; its colour is this much darker than the panes. */
const SILL_GAIN = 1.75;
/** Share of rooms the material lights by itself. */
const LIT = material('curtain-wall').lit;

/** Number of panes that fit a face. */
export const panesOf = (f: Face, spec: FacadeSpec): number => Math.max(1, Math.round(f.length / spec.pane));

/**
 * Skin of a shell over a stack of equal floors. The wall is the glass itself, one piece per room; what stands out in front of it are long strips.
 * Rooms light up as a whole: a piece of glass shows either one stretched pane of the texture, its real panes, or the part that stays dark.
 */
export function skin(b: ModelBuilderApi, shell: Shell, floors: readonly Floor[], spec: FacadeSpec, faces: readonly Face[] = shell.faces): void {
  if (!floors.length || !faces.length) return;
  if (spec.closed) {
    const wall = new Sheet();
    for (const { y0, y1 } of spans(floors, shell.straight, 3)) for (const f of faces) patch(wall, shell, f, 0, f.length, y0, y1, 0, [0, y0, f.length, y1]);
    b.mat(spec.closed.mat, spec.closed.tint);
    return wall.draw(b);
  }
  const far = b.lod === 2, group = far ? Math.max(2, Math.ceil(floors.length / 12)) : 1;
  const storeys: Floor[] = [];
  for (let i = 0; i < floors.length; i += group) storeys.push({ y0: floors[i]!.y0, y1: floors[Math.min(i + group, floors.length) - 1]!.y1 });
  const glass = new Sheet(), dark = new Sheet(), trim = new Sheet();
  const cover = spec.belts ? spec.belts.h * group : 0, foot = Math.max(spec.sill, 0) * group;

  for (const [n, { y0, y1 }] of storeys.entries()) {
    const quiet = b.random() < 1 - spec.night / LIT;
    for (const f of faces) {
      const panes = panesOf(f, spec), step = f.length / panes;
      if (far) {
        // One piece per side: a pane of the texture stands for three real ones and two storeys, so nothing is smaller than a pixel.
        const rows = Math.max(1, Math.round(group / 2)) * STOREY;
        patch(quiet ? dark : glass, shell, f, 0, f.length, y0, y1, 0, quiet ? [0, 0.04, f.length, SILL - 0.04] : [0, 0, Math.max(1, Math.round(panes / 3)) * PANE, rows]);
        if (spec.belts) belt(trim, shell, f, y0 + (spec.belts.y ?? 0), cover, spec.belts.d, { thin: true });
        continue;
      }
      if (foot > 0) patch(dark, shell, f, 0, f.length, y0, y0 + foot, 0, [0, 0.03, panes * PANE, SILL - 0.04]);
      for (let at = 0; at < panes;) {
        const count = Math.round(b.random(spec.rooms[0], spec.rooms[1]));
        // No scraps at the end of a face.
        const end = at + count + spec.rooms[0] > panes ? panes : at + count;
        const column = Math.floor(b.random(0, 4)), row = Math.floor(b.random(0, 2)) * STOREY;
        const [s0, s1, low] = [at * step, end * step, y0 + (foot || cover * (spec.belts?.y ? 0 : 0.98))];
        if (quiet) patch(dark, shell, f, s0, s1, low, y1, 0, [at * PANE + 0.05, 0.04, end * PANE - 0.05, SILL - 0.04]);
        else {
          const single = end - at === 1 || b.random() < 0.6;
          const left = single ? column * PANE + 0.05 : at * PANE, right = single ? left + PANE - 0.1 : end * PANE;
          patch(glass, shell, f, s0, s1, low, y1, 0, [left, row + SILL + 0.06, right, row + STOREY - 0.05]);
        }
        at = end;
      }
      if (spec.belts) belt(trim, shell, f, y0 + (spec.belts.y ?? 0), cover, spec.belts.d);
    }
    if (spec.balconies && !far) balconies(b, shell, faces, storeys[n]!, n, spec, spec.balconies);
  }
  b.mat('curtain-wall', spec.glass);
  glass.draw(b);
  b.mat('curtain-wall', brighter(spec.sillTint ?? spec.glass, SILL_GAIN));
  dark.draw(b);
  if (spec.belts) b.mat(spec.belts.mat, spec.belts.tint);
  trim.draw(b);
  if (spec.uprights && !far) uprights(b, shell, faces, floors, spec, spec.uprights);
  if (spec.veil && !far) veil(b, shell, faces, floors, spec.veil, spec.pane);
}

function uprights(b: ModelBuilderApi, shell: Shell, faces: readonly Face[], floors: readonly Floor[], spec: FacadeSpec, u: Uprights): void {
  const sheet = new Sheet();
  const slim = u.w * u.d < 0.02;
  for (const { y0, y1 } of spans(floors, shell.straight, b.lod === 0 ? 1 : 3)) for (const f of faces) {
    const panes = panesOf(f, spec), n = Math.max(1, Math.round(panes / u.every));
    // From 150 m on every second thin line is enough.
    const every = b.lod === 1 && slim ? 2 : 1;
    for (let i = f.closed ? 1 : 0; i <= n; i += every) upright(sheet, shell, f, (i / n) * f.length, u.w, y0, y1, u.d);
  }
  b.mat(u.mat, u.tint);
  sheet.draw(b);
}

function veil(b: ModelBuilderApi, shell: Shell, faces: readonly Face[], floors: readonly Floor[], out: number, pane: number): void {
  const sheet = new Sheet(), bars = new Sheet();
  for (const { y0, y1 } of spans(floors, shell.straight, 3)) for (const f of faces) {
    patch(sheet, shell, f, 0, f.length, y0, y1, out, [0, y0, f.length, y1]);
    const n = Math.max(1, Math.round(f.length / pane / (b.detail ? 1 : 2)));
    for (let i = f.closed ? 1 : 0; i <= n; i++) upright(bars, shell, f, (i / n) * f.length, 0.05, y0, y1, out + 0.05, out - 0.06);
  }
  b.mat('glass', '#a8c2cc');
  sheet.draw(b);
  b.mat('metal-painted', '#9aa3a8');
  bars.draw(b);
}

function balconies(b: ModelBuilderApi, shell: Shell, faces: readonly Face[], floor: Floor, n: number, spec: FacadeSpec, o: Balconies): void {
  const slab = new Sheet(), rail = new Sheet(), posts = new Sheet();
  const [on, off] = o.rhythm, top = floor.y0 + 1.1;
  for (const f of faces) {
    const panes = panesOf(f, spec), step = f.length / panes, whole = off === 0;
    // Whole groups only, the rest is shared between both ends.
    const groups = whole ? 1 : Math.floor((panes + off) / (on + off));
    if (groups < 1 || f.length < 4) continue;
    const rest = whole ? 0 : (panes - groups * (on + off) + off) / 2;
    const slide = o.stagger && n % 2 ? off / 2 : 0;
    for (let g = 0; g < groups; g++) {
      const s0 = Math.min(panes, rest + g * (on + off) + slide) * step, s1 = whole ? f.length : Math.min(panes, (rest + g * (on + off) + slide + on)) * step;
      if (s1 - s0 < 1.5) continue;
      belt(slab, shell, f, floor.y0 - 0.02, 0.22, o.depth, { from: s0, to: s1, inner: 0 });
      const target = o.rail === 'solid' ? slab : rail;
      const foot = floor.y0 + 0.2;
      patch(target, shell, f, s0, s1, foot, top, o.depth - 0.05, [s0, 0, s1, 1]);
      if (o.rail === 'solid') belt(slab, shell, f, foot, top - foot, o.depth - 0.02, { from: s0, to: s1, inner: o.depth - 0.16 });
      if (!whole) for (const [s, side] of [[s0, -1], [s1, 1]] as const) {
        const nrm = shell.normal(f, s, foot), across = [nrm[2] * side, 0, -nrm[0] * side] as const;
        const [a, c] = side < 0 ? [0, o.depth - 0.05] : [o.depth - 0.05, 0];
        target.quad(shell.point(f, s, foot, a), shell.point(f, s, foot, c), shell.point(f, s, top, c), shell.point(f, s, top, a), [0, 0, o.depth, 1], across);
      }
      if (b.detail && o.rail !== 'solid') belt(posts, shell, f, top, 0.05, o.depth - 0.02, { from: s0, to: s1, inner: o.depth - 0.08 });
      if (b.detail && o.rail === 'bars') for (let s = s0 + 0.15; s < s1; s += 0.3) upright(posts, shell, f, s, 0.03, foot, top, o.depth - 0.03, o.depth - 0.06);
    }
  }
  b.mat(o.mat ?? 'stucco-white', o.tint);
  slab.draw(b);
  if (o.rail === 'glass') b.mat('glass', '#9fc0c8');
  else b.mat('iron-black');
  if (o.rail !== 'bars') rail.draw(b);
  b.mat('steel');
  posts.draw(b);
}

/** Pieces for long strips: one for the whole height when the house is straight, short ones when it turns. */
export function spans(floors: readonly Floor[], straight: boolean, step: number): Floor[] {
  if (straight) return [{ y0: floors[0]!.y0, y1: floors[floors.length - 1]!.y1 }];
  const out: Floor[] = [];
  for (let i = 0; i < floors.length; i += step) out.push({ y0: floors[i]!.y0, y1: floors[Math.min(floors.length, i + step) - 1]!.y1 });
  return out;
}

/** The same colour with `k` times the light. */
export function brighter(hex: string, k: number): string {
  const v = hex.length === 4 ? [...hex.slice(1)].map((c) => parseInt(c + c, 16)) : [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `#${v.map((c) => Math.min(255, Math.round(255 * ((c / 255) ** 2.2 * k) ** (1 / 2.2))).toString(16).padStart(2, '0')).join('')}`;
}
