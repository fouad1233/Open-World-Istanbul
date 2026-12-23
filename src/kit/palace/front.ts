import type { ModelBuilderApi, OpeningSpec, Vec2 } from '@contracts';
import { edges, face, outlineOf, rectPlan, spread } from '../houses/shapes.ts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { classicColumn, orderPilaster, type Order } from './columns.ts';
import { entablature, stoneBalustrade } from './entablature.ts';
import { palaceHoles, palacePane, palaceWindow, windowKey, type PalaceWindow } from './openings.ts';
import { lay, MASONRY, threeSides, type Masonry } from './stone.ts';

/** One floor of a front. */
export interface PalaceStorey {
  h: number;
  /** The same window in every bay; `null` = blind wall. */
  window: PalaceWindow | null;
  /** Height of the sill above the floor line. */
  sill?: number;
  /** What stands between the bays. */
  between?: 'none' | 'pilaster' | 'column' | 'pair';
  order?: Order;
  /** Joints of cut blocks, for ground floors. */
  rustic?: boolean;
  /** Height of the moulding at the top; 0 = none. */
  course?: number;
  /** Full entablature with dentils instead of a plain course. */
  grand?: boolean;
}

export interface PalaceSide {
  bays: number;
  /** Back and court sides: plain frames, no orders. */
  plain?: boolean;
  /** Orders only at the ends of the side. */
  corners?: boolean;
  /** Changes a single opening; return `null` for none. `bay` counts from the left. */
  window?: (storey: number, bay: number, standard: PalaceWindow | null) => PalaceWindow | null;
}

export interface PalaceFrontOptions extends PalaceSide {
  w: number;
  storeys: readonly PalaceStorey[];
  stone?: Masonry;
  /** `false`: the mouldings are drawn by the caller, around the whole block. */
  courses?: boolean;
}

/** Free height for a storey's window and columns below its moulding. */
const clear = (s: PalaceStorey): number => s.h - (s.course ?? 0.6);

/** Foot of every storey, and the total height as the last number. */
export function storeyFeet(storeys: readonly PalaceStorey[]): number[] {
  return storeys.reduce<number[]>((y, s) => [...y, y[y.length - 1]! + s.h], [0]);
}

/** Front of stacked storeys with windows, orders and mouldings; face on z = 0, foot at y = 0. */
export function palaceFront(b: ModelBuilderApi, o: PalaceFrontOptions, shared?: Parts): void {
  const stone = o.stone ?? MASONRY.dolmabahce, feet = storeyFeet(o.storeys), xs = spread(o.bays, o.w), bay = o.w / o.bays;
  if (b.lod === 2) {
    // One dark strip per bay keeps the rhythm of the front on the horizon.
    b.mat('window', '#59605f');
    for (const x of xs) face(b, x, feet[1]! * 0.4, -0.06, bay * 0.3, (feet[feet.length - 1]! - feet[1]! * 0.4) * 0.88);
    return;
  }
  withParts(b, shared, (parts) => o.storeys.forEach((s, k) => parts.at(b, { x: 0, y: feet[k]!, z: 0 }, () => {
    const windows = xs.map((_, i) => {
      const standard = s.window && o.plain ? { ...s.window, kind: plainOf(s.window.kind), balcony: false, apron: 0 } : s.window;
      const chosen = o.window ? o.window(k, i, standard) : standard;
      return chosen && { stone, ...chosen };
    });
    const sill = s.sill ?? 0.9, base = b.lod === 0;
    if (base) {
      lay(b, stone.wall);
      pierced(b, o.w, s.h, windows.flatMap((win, i): OpeningSpec[] => (win ? palaceHoles(win, xs[i]!, sill, o.w) : [])));
      if (s.rustic) joints(b, o.w, clear(s), windows, xs, sill, stone);
    } else face(lay(b, stone.wall), 0, 0, 0, o.w, s.h);
    windows.forEach((win, i) => {
      if (!win) return;
      b.at(xs[i]!, sill, 0, () => palacePane(b, win));
      if (base) parts.add(windowKey(win), { x: xs[i]!, y: sill, z: 0 }, () => palaceWindow(b, win));
    });
    if (!o.plain && s.between && s.between !== 'none') orders(b, parts, o, s, bay, stone);
    if (o.courses !== false && s.course !== 0) b.at(0, clear(s), 0, () => course(b, s, { w: o.w }, stone));
  })));
}

/** Wall face with openings side by side, each with its reveal: a fifth of the triangles of `b.wall`, which matters for 500 windows. */
function pierced(b: ModelBuilderApi, w: number, h: number, holes: readonly OpeningSpec[]): void {
  let from = w / 2;
  const strip = (to: number): void => { if (from - to > 1e-3) face(b, (from + to) / 2, 0, 0, from - to, h); };
  for (const o of holes) {
    const x0 = w / 2 - o.x, ring = outlineOf(o.w, o.h, o.shape, 8).map(([x, y]): Vec2 => [x0 + x, o.y + y]);
    strip(x0 + o.w / 2);
    from = x0 - o.w / 2;
    ring.forEach((a, i) => {
      const c = ring[(i + 1) % ring.length]!;
      if (c[0] < a[0] - 1e-6) b.quad([...a, 0], [...c, 0], [c[0], h, 0], [a[0], h, 0]);
      else if (c[0] > a[0] + 1e-6) b.quad([c[0], 0, 0], [a[0], 0, 0], [...a, 0], [...c, 0]);
      b.quad([...a, 0], [...a, 0.42], [...c, 0.42], [...c, 0]);
    });
  }
  strip(-w / 2);
}

const plainOf = (kind: PalaceWindow['kind']): PalaceWindow['kind'] => (kind === 'arched' || kind === 'moorish' || kind === 'triple' ? 'arched' : kind === 'grille' || kind === 'round' || kind === 'pointed' ? kind : kind === 'tiled' ? 'pointed' : 'plain');

function course(b: ModelBuilderApi, s: PalaceStorey, along: { w?: number; plan?: readonly Vec2[]; dentilSides?: readonly number[] }, stone: Masonry): void {
  const h = s.course ?? 0.6;
  entablature(b, { ...along, h, kind: s.grand ? 'full' : 'course', out: s.grand ? h * 0.55 : Math.min(0.5, h * 0.75), dentils: s.grand, stone: stone.trim });
}

/** Columns or pilasters at the edges of the bays, on pedestals as high as the sill, each under its own piece of entablature. */
function orders(b: ModelBuilderApi, parts: Parts, o: PalaceFrontOptions, s: PalaceStorey, bay: number, stone: Masonry): void {
  const order = s.order ?? 'corinthian', foot = s.rustic ? 0 : Math.min(1, s.sill ?? 0.9), h = clear(s) - foot, column = s.between !== 'pilaster';
  const free = bay - Math.max(...[s.window?.w ?? 0]) - 0.5, r = Math.min(h / 19, free * (s.between === 'pair' ? 0.19 : 0.36)), offsets = s.between === 'pair' ? [r * 1.75, -r * 1.75] : [0];
  const reach = r * 1.35 * (s.between === 'pair' ? 2.35 : 1);
  for (let i = 0; i <= o.bays; i++) {
    if (o.corners && i > 0 && i < o.bays) continue;
    const edge = i === 0 ? -reach : i === o.bays ? reach : 0, x = o.w / 2 - i * bay + edge, out = r * 1.5;
    if (foot > 0 && b.lod === 0) lay(b, stone.trim).box(reach * 2, foot, out, { x, z: -out / 2, skip: 'kb' });
    for (const dx of offsets) {
      if (column) parts.add(`engaged${order}${h.toFixed(2)}${r.toFixed(2)}${stone.shaft.tint}`, { x: x + dx, y: foot, z: -0.02 }, () => classicColumn(b, { h, r, order, engaged: true, shaft: stone.shaft, trim: stone.trim }));
      else parts.add(`pilaster${order}${h.toFixed(2)}${r.toFixed(2)}${stone.trim.tint}`, { x: x + dx, y: foot, z: 0 }, () => orderPilaster(b, { h, w: r * 1.9, order, stone: stone.trim }));
    }
    if (b.lod === 0 && column) b.at(0, clear(s), 0, () => course(b, s, { plan: [...threeSides(x, reach, out)] }, stone));
  }
}

/** Horizontal joints of a rusticated wall, drawn as raised blocks between the openings. */
function joints(b: ModelBuilderApi, w: number, h: number, windows: ReadonlyArray<PalaceWindow | null>, xs: readonly number[], sill: number, stone: Masonry): void {
  const n = Math.max(3, Math.round(h / 0.48)), step = h / n;
  lay(b, stone.wall);
  for (let k = 0; k < n; k++) {
    const y = k * step;
    // Free stretches of this course between the surrounds of the windows.
    let from = w / 2;
    const block = (to: number): void => {
      if (from - to > 0.2) b.box(from - to, step - 0.05, 0.07, { x: (from + to) / 2, y: y + 0.025, z: -0.035, skip: 'k' });
    };
    windows.forEach((win, i) => {
      if (!win || y + step < sill - 0.2 || y > sill + win.h + 0.2) return;
      const half = win.w / 2 + 0.22;
      block(xs[i]! + half);
      from = xs[i]! - half;
    });
    block(-w / 2);
  }
}

export interface PalaceBlockOptions {
  w: number;
  d: number;
  storeys: readonly PalaceStorey[];
  stone?: Masonry;
  /** `false` leaves a side out, where another block stands against it. */
  front?: PalaceSide | false;
  left?: PalaceSide | false;
  right?: PalaceSide | false;
  back?: PalaceSide | false;
  /** Edge of the roof. */
  crown?: 'balustrade' | 'plain';
  crownHeight?: number;
  urns?: number;
  roof?: 'hip' | 'flat' | 'none';
  roofHeight?: number;
  roofMaterial?: string;
}

/** Free-standing block of a palace, bank or hotel: four fronts, mouldings around, balustrade and low lead roof; centred, front at z = -d / 2. */
export function palaceBlock(b: ModelBuilderApi, o: PalaceBlockOptions, shared?: Parts): void {
  const stone = o.stone ?? MASONRY.dolmabahce, feet = storeyFeet(o.storeys), top = feet[feet.length - 1]!, plan = rectPlan(o.w, o.d);
  const sides: ReadonlyArray<PalaceSide | false> = [o.front ?? { bays: Math.round(o.w / 3.4) }, o.right ?? { bays: Math.round(o.d / 3.6) }, o.back ?? { bays: Math.round(o.w / 3.6), plain: true }, o.left ?? { bays: Math.round(o.d / 3.6) }];
  withParts(b, shared, (parts) => {
    b.at(0, 0, 0, () => b.collideBox(o.w, top, o.d));
    if (b.lod === 2) lay(b, stone.wall).box(o.w, top + (o.crown === 'balustrade' ? (o.crownHeight ?? 1.2) : 0), o.d, { skip: 'b' });
    edges(plan).forEach((e, i) => {
      const side = sides[i];
      if (side) parts.at(b, { x: e.x, z: e.z, ry: e.ry }, () => palaceFront(b, { ...side, w: e.length, storeys: o.storeys, stone, courses: false }, parts));
    });
    const open = [0, 1, 2, 3].filter((i) => sides[i]);
    o.storeys.forEach((s, k) => { if (s.course !== 0) b.at(0, feet[k]! + clear(s), 0, () => course(b, s, { plan, dentilSides: open.filter((i) => !(sides[i] as PalaceSide).plain) }, stone)); });
    if (o.crown === 'balustrade') for (const i of open) {
      const e = edges(plan)[i]!, plain = (sides[i] as PalaceSide).plain;
      parts.at(b, { x: e.x, y: top, z: e.z, ry: e.ry }, () => parts.at(b, { x: 0, z: 0.2 }, () => stoneBalustrade(b, { length: e.length - 0.4, h: o.crownHeight ?? 1.2, bay: e.length / Math.max(1, Math.round(e.length / 3.6)), urns: plain ? 0 : o.urns ?? 0, urnHeight: 1.3, solid: plain, stone: stone.trim }, parts)));
    }
    if (o.roof !== 'none') {
      b.mat(o.roof === 'flat' ? 'roof-felt' : o.roofMaterial ?? 'lead');
      if (o.roof === 'flat') b.quad([-o.w / 2, top, o.d / 2], [o.w / 2, top, o.d / 2], [o.w / 2, top, -o.d / 2], [-o.w / 2, top, -o.d / 2]);
      else b.roof('hip', o.w - 0.1, o.d - 0.1, o.roofHeight ?? Math.min(o.w, o.d) * 0.13, { y: top - 0.02, overhang: o.crown === 'balustrade' ? 0 : 0.4 });
    }
  });
}
