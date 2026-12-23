import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { portico } from '../arcades.ts';
import { alem, leadDome } from '../domes.ts';
import { minaret, type MinaretOptions } from '../minaret.ts';
import { Parts } from '../parts.ts';
import { woodenDoor } from '../portal.ts';
import { moulding, polygonOutline, rectOutline } from '../shapes.ts';
import { facade, type WindowRow } from '../windows.ts';
import { modernMosque } from './modern.ts';

/** Family of ordinary mosques. */
export type NeighbourhoodStyle = 'old' | 'revival' | 'tiled' | 'modern';

/** Footprint, seed and style of an ordinary mosque. */
export interface NeighbourhoodMosqueOptions {
  /** Footprint that everything stays inside, 8 to 40 m. */
  width: number;
  depth: number;
  seed: number;
  /**
   * `old` stone mosque with one dome; `revival` concrete mosque of the last decades with semi-domes and tiled walls;
   * `tiled` small mosque with a hipped tile roof; `modern`. Default: chosen by seed and size.
   */
  style?: NeighbourhoodStyle;
}

/** Repeatable numbers 0..1 of one mosque, independent of the builder's own random stream. */
function dice(seed: number): (min?: number, max?: number) => number {
  let s = (Math.imul(seed | 0, 0x9e3779b1) ^ 0x5bd1e995) >>> 0;
  return (min = 0, max = 1) => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return min + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min);
  };
}

interface Look {
  walls: string; tint?: string; trim: string; trimTint?: string;
  dome: string; domeTint?: string;
  minaret: MinaretOptions['style']; minaretStone: string;
}

/** Style that suits a footprint; small plots get tiled roofs and old stone, big ones the concrete revival. */
export function neighbourhoodStyle(o: Pick<NeighbourhoodMosqueOptions, 'width' | 'depth' | 'seed'>): NeighbourhoodStyle {
  const r = dice(o.seed + 77)(), small = Math.min(o.width, o.depth) < 12;
  if (small) return r < 0.5 ? 'tiled' : r < 0.85 ? 'old' : 'revival';
  return r < 0.22 ? 'old' : r < 0.9 ? 'revival' : 'modern';
}

/** Ordinary mosque of a quarter for any footprint of 8 to 40 m, different for every seed; plain geometry, no instancing. Entrance to -Z. */
export function neighbourhoodMosque(b: ModelBuilderApi, o: NeighbourhoodMosqueOptions): void {
  const width = Math.max(7, o.width), depth = Math.max(7, o.depth), rnd = dice(o.seed), style = o.style ?? neighbourhoodStyle(o);
  if (style === 'modern') return modernMosque(b, { width, depth, seed: o.seed, kind: rnd() < 0.5 ? 'cube' : 'shell' });
  const parts = new Parts(), look = lookOf(style, rnd);
  const mh = Math.min(width, depth), porch = Math.min(4.6, Math.max(2.2, depth * 0.2)), size = mh < 9 ? 0.75 : 1;
  const hallW = width - 0.8, hallD = depth - porch - 0.8, z0 = porch / 2, short = Math.min(hallW, hallD);
  const wall = style === 'tiled' ? 4.4 + short * 0.09 + rnd(0, 0.8) : 4.2 + short * 0.2 + rnd(0, 1.2);
  const twins = style === 'revival' && width > 22 && rnd() < 0.6, handed = rnd() < 0.5 ? 1 : -1;
  const height = style === 'tiled' ? wall * 2.4 + 4 : Math.min(62, wall * 2.3 + short * 0.75 + rnd(2, 8)), R = Math.max(0.62, height / 42), base = R * (look.minaret === 'empire' ? 2.5 : 2.9);

  b.at(0, 0, 0, () => {
    // Prayer hall.
    parts.at(b, { x: 0, y: 0, z: z0 }, () => {
      const lower = style === 'tiled' || style === 'old' ? 'grille' : 'tall';
      for (let k = 0; k < 4; k++) {
        const length = k % 2 ? hallD : hallW, off = (k % 2 ? hallW : hallD) / 2, n = Math.max(1, Math.min(b.lod === 1 ? 4 : 5, Math.round(length / 4)));
        const rows: WindowRow[] = [{ kind: lower, w: 1.1 * size, h: wall * (lower === 'tall' ? 0.36 : 0.25), y: wall * 0.13, count: n, trim: look.trim, simple: true, skip: k === 0 ? (i) => Math.abs(i - (n - 1) / 2) < 0.8 : undefined }];
        if (wall > 5.6) rows.push({ kind: 'lattice', w: 0.9 * size, h: wall * 0.2, y: wall * 0.64, count: b.lod === 1 ? Math.min(n, 3) : n, trim: look.trim, simple: true, reveal: -0.03 });
        parts.at(b, { x: -off * Math.sin((k * Math.PI) / 2), z: -off * Math.cos((k * Math.PI) / 2), ry: (k * Math.PI) / 2 }, () => wallOf(b, parts, length, wall, rows, look));
      }
      b.collideBox(hallW, wall, hallD);
      b.at(0, wall, 0, () => {
        if (style === 'tiled') b.mat('roof-tile', rnd() < 0.5 ? '#a85a40' : undefined).roof('hip', hallW, hallD, short * rnd(0.2, 0.27), { overhang: 0.6 });
        else roofscape(b, hallW, hallD, look, rnd, style);
      });
    });

    // Porch, door and minaret in the front strip.
    const sideFree = width - (twins ? 2 : 1) * (base + 0.3), shift = twins ? 0 : (-handed * (base + 0.3)) / 2, front = -depth / 2 + 0.3;
    parts.at(b, { x: shift, z: front + 0.2 }, () => {
      const w = Math.min(sideFree, hallW) - 1, bays = Math.max(1, Math.min(5, Math.round(w / 3.4))), columnH = Math.min(wall * 0.52, 3.6);
      const glazed = style === 'revival' && rnd() < 0.35, d = porch - 0.2;
      if (glazed) {
        // Later aluminium-framed glazing instead of open arches.
        b.mat('metal-painted', '#e4e4e0').box(w, 3.1, d, { z: d / 2, skip: 'bk' }).collideBox(w, 3.1, d, { z: d / 2 });
        b.mat('window').quad([w / 2 - 0.2, 0.5, -0.03], [-w / 2 + 0.2, 0.5, -0.03], [-w / 2 + 0.2, 2.8, -0.03], [w / 2 - 0.2, 2.8, -0.03]);
        if (b.detail) b.mat('metal-painted', '#e4e4e0').repeat(bays * 2 + 1, [(w - 0.4) / (bays * 2), 0, 0], () => b.box(0.08, 2.4, 0.08, { x: -w / 2 + 0.2, y: 0.5, z: -0.04, skip: 'k' }));
        b.mat(look.dome, look.domeTint).quad([w / 2 + 0.4, 3.1, -0.4], [-w / 2 - 0.4, 3.1, -0.4], [-w / 2 - 0.4, 3.9, d], [w / 2 + 0.4, 3.9, d]);
      } else if (style === 'tiled') {
        b.mat('roof-tile').at(0, 2.9, 0, () => b.quad([w / 2 + 0.3, 0, -0.5], [-w / 2 - 0.3, 0, -0.5], [-w / 2 - 0.3, 0.9, d], [w / 2 + 0.3, 0.9, d]));
        if (b.lod < 2) for (let i = 0; i <= bays; i++) b.mat('wood-dark').box(0.2, 2.9, 0.2, { x: w * (i / bays - 0.5) * 0.96, skip: 'bt' });
      } else if (b.lod < 2 && w > 2) portico(b, { bays, bay: w / bays, depth: d, columnH, top: columnH + Math.min(1.9, (w / bays) * 0.62), stone: look.trim, capital: 'lozenge', lamps: false, middle: false, roof: b.lod === 0 && short > 11 && bays < 5 ? 'domes' : 'shed', sides: false }, parts);
      else b.mat(look.trim).box(w, columnH + 1.6, d, { z: d / 2, skip: 'b' });
      if (b.detail) {
        b.at(0, 0, d - 0.1, () => woodenDoor(b, 1.7, 2.5));
        b.sign('CAMİİ', 1.5, 0.3, { y: 2.65, z: d - 0.2, background: '#1f4a3a', color: '#e8cf8a', font: 'serif' });
      }
      b.light([0, 2.8, d * 0.5], { intensity: 90, range: 11 }).anchor('door.main', [0, 0, d - 1]);
    });
    const count = height > 42 ? 2 : height > 34 && rnd() < 0.4 ? 2 : 1;
    for (const s of twins ? [1, -1] : [handed]) b.at(s * (width / 2 - Math.max(base / 2, R * 1.9)), 0, front + base / 2, () => minaret(b, {
      height, radius: R, base: Math.min(wall, height * 0.3), balconies: count, floors: count === 1 ? [0.64] : [0.54, 0.7], style: look.minaret, stone: look.minaretStone, simple: true, cap: look.dome,
    }));
    for (const s of [1, -1]) b.light([s * (hallW / 2 + 3), 0.4, z0], { color: '#ffd9a6', intensity: 500, range: wall * 3, direction: [-s * 0.5, 0.85, 0], angle: 0.8 });
  });
  parts.flush(b, 0);
}

function lookOf(style: NeighbourhoodStyle, rnd: (a?: number, b?: number) => number): Look {
  const pick = <T,>(...list: readonly T[]): T => list[Math.floor(rnd() * list.length) % list.length]!;
  if (style === 'old') {
    const walls = pick('limestone', 'brick-byzantine', 'ashlar-rough');
    return { walls, trim: 'limestone-pale', dome: 'lead', minaret: pick('classical', 'classical', 'brick'), minaretStone: walls === 'brick-byzantine' ? 'brick-pink' : 'limestone-pale' };
  }
  if (style === 'tiled') {
    const walls = pick('stucco-white', 'plaster', 'rubble-wall'), tint = walls === 'plaster' ? pick('#e8d9ae', '#e2b9a0', '#c9d6cf') : undefined;
    return { walls, tint, trim: 'limestone-pale', dome: 'lead', minaret: pick('brick', 'classical'), minaretStone: pick('stucco-white', 'brick-pink') };
  }
  const walls = pick('limestone-pale', 'stucco-white', 'limestone', 'marble', 'plaster'), dome = pick('lead', 'lead', 'lead', 'lead-dark', 'lead-dark', 'steel', 'copper-green');
  return { walls, tint: walls === 'plaster' ? pick('#ead9b8', '#dfc3b0') : undefined, trim: pick('marble', 'limestone-pale'), dome, minaret: pick('classical', 'fluted', 'empire'), minaretStone: walls === 'plaster' ? 'stucco-white' : pick('limestone-pale', 'stucco-white') };
}

function wallOf(b: ModelBuilderApi, parts: Parts, length: number, h: number, rows: readonly WindowRow[], look: Look): void {
  b.at(0, 0, 0, () => {
    facade(b, { length, h, thickness: 0.5, rows, stone: look.walls, tint: look.tint, collide: false }, parts);
  });
}

/** Domes over the flat roof: one, or a cascade of semi-domes, with corner domes when there is room. */
function roofscape(b: ModelBuilderApi, w: number, d: number, look: Look, rnd: (a?: number, b?: number) => number, style: NeighbourhoodStyle): void {
  const short = Math.min(w, d), long = Math.max(w, d), alongX = w > d, cover = (): ModelBuilderApi => b.mat(look.dome, look.domeTint);
  b.mat(look.trim);
  moulding(b, rectOutline(w, d), -0.4, 0.7);
  cover().box(w - 0.1, 0.12, d - 0.1, { y: 0.05, skip: b.lod === 2 ? 'blrfk' : 'b' });
  const cascade = style === 'revival' && short > 13 && rnd() < 0.7;
  const r = cascade ? short * rnd(0.25, 0.29) : short * rnd(0.36, 0.42), octagon = short * (cascade ? 0.13 : 0.08) + rnd(0, 0.6), drumH = r * rnd(0.22, 0.34), rise = r * rnd(0.74, 0.95), top = octagon + drumH;
  const dome = (R: number, up: number, y: number, finial: number, half = false): void => {
    b.at(0, y, 0, () => {
      // Economical domes: the shared ones carry more detail than a side street needs.
      if (b.lod === 0) return leadDome(b, { r: R, rise: up, segments: half ? 16 : R > 5 ? 24 : R > 3 ? 14 : 7, ribs: 0, alem: 0, half, material: look.dome });
      const n = b.lod === 1 ? (R > 3 && !half ? 3 : 2) : R > 5 && !half ? 2 : 1, sides = half ? (b.lod === 1 ? 4 : 3) : b.lod === 1 ? (R > 3 ? 8 : 5) : R > 5 ? 8 : 3;
      cover().lathe(Array.from({ length: n + 1 }, (_, i): Vec2 => [i === n ? 0 : R * Math.cos((i / n) * 1.5), up * Math.sin(((i / n) * Math.PI) / 2)]), { segments: Math.min(8, sides), caps: false, ...(half ? { start: 0, sweep: Math.PI } : {}) });
    });
    if (finial && b.lod < 2) b.at(0, y + up, 0, () => alem(b, finial, { fine: false }));
  };
  // Square or octagonal foot, windowed drum.
  const side = r * 2.12;
  b.mat(look.walls, look.tint);
  if (cascade) b.box(side, octagon, side, { skip: 'bt' });
  else b.cylinder((r * 1.1) / Math.cos(Math.PI / 8), octagon, { segments: 8, flat: true, caps: false });
  if (b.lod < 2) cover().polygon((cascade ? rectOutline(side, side) : polygonOutline(8, r * 1.1)).map(([x, z]): Vec3 => [x, octagon, z]));
  const n = b.lod === 0 ? 16 : 8;
  b.mat(look.trim).cylinder(r * 1.02, drumH, { y: octagon, segments: b.lod === 0 ? 16 : b.lod === 1 ? 8 : 6, flat: true, caps: false });
  if (b.lod < 2) {
    b.mat('glass-lit', '#6d5a3a').ring(n, r * (b.lod ? 0.96 : 1.01), () => {
      const h = drumH * 0.66, q = Math.min(r * 0.08, h * 0.42);
      b.polygon([[q, 0, -0.05], [-q, 0, -0.05], [-q, h * 0.7, -0.05], [0, h, -0.05], [q, h * 0.7, -0.05]].map(([x, y, z]): Vec3 => [x!, y! + octagon + drumH * 0.16, z!]));
    });
    if (b.lod === 0) {
      b.mat(look.trim);
      moulding(b, polygonOutline(16, r * 1.02), top - 0.35, 0.5);
    }
  }
  dome(r * 1.05, rise, top, r * 0.22 + 0.5);
  if (cascade) for (let k = 0; k < 4; k++) {
    const room = (k % 2 ? w : d) / 2 - side / 2, R = Math.min(r * 0.9, room - 0.3);
    if (R > 1.4) b.at({ x: (-side / 2) * Math.sin((k * Math.PI) / 2), z: (-side / 2) * Math.cos((k * Math.PI) / 2), ry: (k * Math.PI) / 2 }, () => {
      if (b.lod < 2) b.mat(look.walls, look.tint).cylinder(R, octagon * 0.35, { segments: 8, start: 0, sweep: Math.PI, caps: false });
      dome(R, Math.min(R * 0.8, octagon * 0.9), octagon * 0.35, 0, true);
    });
  }
  const corner = cascade ? Math.min(short * 0.11, (w - side) * 0.22, (d - side) * 0.22) : Math.min(short * 0.1, 1.6);
  if (b.lod < 2 && corner > 0.8 && (cascade || rnd() < 0.5)) for (const x of [1, -1]) for (const z of [1, -1]) b.at(x * (w / 2 - corner * 1.35), 0, z * (d / 2 - corner * 1.35), () => {
    b.mat(look.trim).cylinder(corner * 1.05, corner * 0.6, { segments: b.lod ? 5 : 8, flat: true, caps: false });
    dome(corner, corner * 0.85, corner * 0.6, 0);
  });
  // A long hall gets a second row of small domes beside the main one.
  const spare = (long - side) / 2;
  if (!cascade && spare > 4) for (const s of [1, -1]) for (const k of [-1, 0, 1]) {
    const R = Math.min(spare * 0.42, short * 0.14), along = s * (side / 2 + spare / 2), across = k * short * 0.32;
    b.at(alongX ? along : across, 0.1, alongX ? across : along, () => dome(R, R * 0.8, 0, 0));
  }
}
