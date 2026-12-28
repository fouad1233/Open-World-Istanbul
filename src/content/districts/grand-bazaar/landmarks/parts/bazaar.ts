/**
 * The Grand Bazaar as one quarter of its real street plan: vaulted and painted streets, lit shop fronts by trade, tiled roofs, the two
 * bedestens with their lead domes and the stone gates. Model frame: +X east, +Z south (heading 0), y = 0 at the lowest street of the quarter.
 */
import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { nearCopies } from '@kit/near/index.ts';
import { bazaarRoof } from '@kit/ottoman/index.ts';
import { baysOf, baseOf, hasShop, PIER, QUARTERS, quarterOf, recessOf, segmentsOf, setsOf, type Bay, type QuarterId, type Seg } from './bays.ts';
import { GATES } from './streets.ts';
import { farGoods, SILL, WARES } from './wares.ts';

const BOARD = ['#7c1f1c', '#1d4d3a', '#1e3a62', '#5a3414'];
const CLOTH = ['#a3262a', '#22457a', '#d9c7a0', '#2f6b4f', '#8b2e63', '#c4742a'];
const SIGNS = [
  ['Nur Kuyumcu', 'Altın Sarayı', 'Sarraf Yadigâr'], ['Zümrüt Halı', 'Kervan Kilim', 'Halıcı Nazım'], ['İpek Yazma', 'Gül Kumaş', 'Peştamal Evi'],
  ['Işık Avize', 'Çini Dünyası', 'Antika Köşesi'], ['Meşin Deri', 'Usta Çanta', 'Yemeni Pabuç'],
];
const SPRING = 4.1, MASS = 4.35;

/** A slab of the cross section from (x0, y0) to (x1, y1), `long` along the street. */
function slab(b: ModelBuilderApi, x0: number, y0: number, x1: number, y1: number, long: number, thick: number, z = 0): void {
  b.at({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, z, rz: Math.atan2(y1 - y0, x1 - x0) }, () => void b.box(Math.hypot(x1 - x0, y1 - y0) + 0.04, thick, long));
}

/** Carcass of a show window: piers, base, lit recess with coarse goods, board. Front in the plane z = 0 looking to −Z. The fine goods come near the player. */
function front(b: ModelBuilderApi, kind: number, long: number, recess: number): void {
  const open = long - PIER, sill = SILL[kind]!, top = 2.8;
  b.mat('limestone').box(PIER, SPRING - 0.5, recess + 0.06, { x: -long / 2, z: recess / 2 - 0.03, skip: 'tbk' });
  b.mat('wood-dark').box(open, sill, recess * 0.98, { z: recess / 2, skip: 'bklr' }).box(open, 0.05, 0.05, { y: sill - 0.04, z: -0.015, skip: 'kblr' });
  b.mat('brass').box(open, 0.025, 0.02, { y: sill + 0.012, z: 0.004, skip: 'kblr' });
  b.mat('wood-painted', BOARD[Math.floor(b.random() * BOARD.length)]!).box(open, 0.52, recess, { y: top, z: recess / 2, skip: 'tklr' });
  b.mat('led-white', '#e8c48c').box(open - 0.1, 0.03, 0.04, { y: top - 0.03, z: 0.07, skip: 'tlr' });
  farGoods(b, kind, open, recess);
  if (b.random() < 0.16) b.sign(SIGNS[kind]![Math.floor(b.random() * 3)]!, Math.min(open - 0.2, 3.4), 0.38, { y: top + 0.07, z: -0.012, background: '#2a160c', color: '#f4cd6a', glow: 0.25 });
  b.mat('plaster', '#e8bd5c').box(long, SPRING - top - 0.42, 0.1, { y: top + 0.52, z: 0.05, skip: 'tbklr' });
}

/** Window and awning of a shop on the outer edge of the bazaar. */
function outside(b: ModelBuilderApi, long: number, back: number, side: number): void {
  b.mat('window').box(0.05, 1.7, long - 1, { x: back, y: 0.9 });
  b.mat('fabric', CLOTH[Math.floor(b.random() * CLOTH.length)]!).box(0.8, 0.08, long - 0.6, { x: back + side * 0.4, y: 2.8 });
}

/** Painted pointed vault and tiled roof over a whole piece of street: cream ceiling, red spring line, blue ridge band, ribs, high windows that let the day in. */
function vault(b: ModelBuilderApi, half: number, len: number, bays: readonly Bay[], ribs: number): void {
  const w = half + 0.3, crown = SPRING + half * 0.78, knee = SPRING + half * 0.56;
  for (const s of [1, -1]) {
    b.mat('plaster', '#f1e2bd');
    slab(b, s * w, SPRING, s * half * 0.68, knee, len, 0.12);
    slab(b, s * half * 0.68, knee, 0, crown, len, 0.12);
    b.mat('plaster', '#a8402f').box(0.12, 0.2, len, { x: s * (w - 0.12), y: SPRING - 0.12, skip: 'fk' });
    b.mat('plaster', '#2f5f8a');
    slab(b, s * half * 0.2, crown - half * 0.07 - 0.09, 0, crown - 0.09, len, 0.02);
    bays.forEach((bay, i) => {
      const z = bay.at - len / 2, start = z - bay.long / 2 + 0.2;
      b.mat('led-white', '#cfe4ff');
      slab(b, s * half * 0.55, knee + half * 0.04 - 0.1, s * half * 0.3, knee + half * 0.13 - 0.1, 0.8, 0.02, z);
      if ((i + ribs) % 2) return;
      b.mat('plaster', '#c2543a');
      slab(b, s * (w - 0.08), SPRING - 0.1, s * half * 0.66, knee - 0.14, 0.42, 0.14, start);
      b.mat('plaster', '#efd9a2');
      slab(b, s * half * 0.66, knee - 0.14, 0, crown - 0.14, 0.42, 0.14, start);
    });
  }
}

/** Brass lantern on a chain in the middle of the lane. */
function lantern(b: ModelBuilderApi, top: number): void {
  b.mat('iron-black').cylinder(0.012, 0.95, { y: top - 0.95, segments: 3, caps: false });
  b.mat('led-amber', '#b9813a').lathe([[0.05, 0], [0.19, 0.12], [0.2, 0.26], [0.09, 0.42]], { y: top - 1.38, segments: 8, caps: false });
  b.mat('brass').lathe([[0.12, 0.38], [0.1, 0.46], [0.02, 0.58]], { y: top - 1.38, segments: 8, caps: false }).lathe([[0, -0.08], [0.08, 0.02]], { y: top - 1.38, segments: 8, caps: false });
}

/** Two tiled pitches over a piece of street. */
function roof(b: ModelBuilderApi, half: number, long: number): void {
  b.mat('roof-tile-old', ['#9a5640', '#8a4d3b', '#a4634a'][Math.floor(b.random() * 3)]!);
  // The pitch breaks above the knee of the vault, so it stays clear of the ceiling.
  const x = half * 0.74, y = SPRING + half * 0.56 + 0.2;
  for (const s of [1, -1]) {
    slab(b, s * (half + 0.6), MASS, s * x, y, long, 0.12);
    slab(b, s * x, y, 0, SPRING + half * 0.78 + 0.6, long, 0.12);
  }
}

/** Shop rooms as solid blocks from the ground of the quarter to the eaves, merged over equal bays. */
function masses(b: ModelBuilderApi, s: Seg, base: number, depths: readonly number[], side: number, long: number): void {
  // From afar the windows are not drawn and the block reaches the street.
  for (let i = 0, j = 0; i < depths.length; i = j) {
    for (j = i + 1; j < depths.length && Math.abs(depths[j]! - depths[i]!) < 0.3 && recessOf(depths[j]!) === recessOf(depths[i]!); j++);
    const d = depths[i]!;
    if (d < 0.5) continue;
    const r = b.lod ? 0.1 : recessOf(d), at = ((i + j) / 2) * long, top = s.y0 + ((s.y1 - s.y0) * at) / s.len - base + MASS, run = (j - i) * long;
    const x = s.x0 + s.ux * at, z = s.z0 + s.uz * at, off = side * (s.half + r + (d - r) / 2), [cx, cz] = QUARTERS[quarterOf(s.x0 + (s.ux * s.len) / 2, s.z0 + (s.uz * s.len) / 2)];
    b.at({ x: x + s.uz * off - cx, z: z - s.ux * off - cz, ry: Math.atan2(s.ux, s.uz) }, () => {
      b.solid(() => b.mat('plaster', '#d9bd8c').box(d - r, top, run, { skip: 'bt' }));
      b.mat('roof-tile-old', '#93533e').box(d + 0.1, 0.14, run, { y: top - 0.1 });
      if (!b.lod) b.collideBox(r, top, run, { x: -side * (d / 2) });
    });
  }
}

/** Stone gate with a pointed arch, gilded crest and the name of the bazaar above it. */
function gateway(b: ModelBuilderApi, half: number): void {
  const w = half * 2 - 0.2;
  b.solid(() => { for (const s of [1, -1]) b.mat('limestone').box(1.5, 5, 1.6, { x: s * (w / 2 + 0.75) }); });
  b.mat('limestone').arch(w, 5, 1.6, { shape: 'pointed', pier: 1.5, top: 2.4 });
  b.mat('marble').box(w + 0.4, 1.3, 0.14, { y: 5.75, z: -0.86 }).box(w + 3.4, 0.3, 2, { y: 7.4 });
  b.sign('KAPALI ÇARŞI  1461', w + 0.1, 0.85, { y: 5.98, z: -0.95, background: '#163d2c', color: '#f0c75a' });
  b.mat('metal-plate', '#dca92c').at({ y: 8.1, z: -0.3, rx: Math.PI / 2 }, () => void b.cylinder(0.55, 0.18, { segments: 14 }));
  for (let x = -w / 2 - 0.9; x <= w / 2 + 0.9; x += 0.75) b.mat('limestone').box(0.4, 0.5, 0.4, { x, y: 7.7, z: -0.7 });
  b.anchor('photo.1', [0, 0, -7], Math.PI);
}

/** Bedesten: the old stone core of the bazaar, lead domes on thick walls. Position in the frame of `streets.ts`. */
const BEDESTENS = [
  { x: 31, z: 3, w: 42, d: 27, ry: 0.13 },
  { x: 124, z: 37, w: 29, d: 40, ry: 0.13 },
] as const;

function bazaar(b: ModelBuilderApi, id: QuarterId): void {
  const [cx, cz] = QUARTERS[id], base = baseOf(id), lod = b.lod;
  let count = 0, lamps = 0;
  for (const s of segmentsOf(id)) {
    const ry = Math.atan2(s.ux, s.uz), rise = s.y1 - s.y0, middle = s.y0 + rise / 2 - base;
    const place = (at: number, y: number, fn: () => void): void => { b.at({ x: s.x0 + s.ux * at - cx, y, z: s.z0 + s.uz * at - cz, ry }, fn); };
    if (lod === 2) {
      if (s.len >= 6) place(s.len / 2, 0, () => void b.mat('roof-tile-old', '#94543f').box(s.half * 2 + 4, middle + SPRING + s.half * 0.78 + 0.6, s.len, { skip: 'b' }));
      continue;
    }
    const bays = baysOf(s, base, lod ? 9 : 5.8), long = bays[0]!.long;
    ([1, -1] as const).forEach((side, k) => masses(b, s, base, bays.map((bay) => bay.depths[k as 0 | 1]), side, long));
    // Vault and roof climb with the street.
    place(s.len / 2, middle, () => void b.at({ rx: -Math.atan2(rise, s.len) }, () => {
      roof(b, s.half, s.len);
      if (!lod) vault(b, s.half, s.len, bays, count % 2);
    }));
    if (lod) continue;
    for (const bay of bays) {
      place(bay.at, bay.y, () => {
        ([1, -1] as const).forEach((side, k) => {
          if (!hasShop(bay, k as 0 | 1)) return;
          const depth = bay.depths[k as 0 | 1];
          b.at({ x: side * s.half, ry: (side * Math.PI) / 2 }, () => front(b, s.kind, long, recessOf(depth)));
          if (depth > 3.3) outside(b, long, side * (s.half + depth + 0.03), side);
        });
        if (count % 3 === 1) {
          lantern(b, SPRING + s.half * 0.78 - 0.05);
          if (count % 24 === 1 && lamps++ < 12) b.light([0, 3.3, 0], { color: '#ffc57a', intensity: 40, range: 13 });
        }
        if (count % 17 === 5) b.anchor('lean.1', [s.half - 0.5, 0, 0], Math.PI / 2);
      });
      count++;
    }
  }
  for (const d of BEDESTENS) if (quarterOf(d.x, d.z) === id) {
    const h = 56.5 - base + 4.4;
    b.at({ x: d.x - cx, z: d.z - cz, ry: d.ry }, () => {
      b.solid(() => b.mat('brick-byzantine').box(d.w, h, d.d, { skip: 'bt' }));
      b.mat('limestone').box(d.w + 0.6, 0.45, d.d + 0.6, { y: h - 0.2 });
      b.at(0, h + 0.2, 0, () => bazaarRoof(b, { width: d.w - 1, depth: d.d - 1, kind: 'domes', bay: 8.4 }));
    });
  }
  for (const [x, z, y, ry, half] of GATES) if (quarterOf(x, z) === id) b.at({ x: x - cx, y: y - base, z: z - cz, ry }, () => gateway(b, half));
}

export const bazaarQuarter = (id: QuarterId): LandmarkBuilder => ({
  build: (b) => bazaar(b, id),
  live(ctx, site) {
    const [cx, cz] = QUARTERS[id], base = baseOf(id);
    return nearCopies(ctx, site, 'grand-bazaar', WARES, segmentsOf(id).map((s) => ({
      x0: s.x0 - cx, z0: s.z0 - cz, x1: s.x0 + s.ux * s.len - cx, z1: s.z0 + s.uz * s.len - cz, y: (s.y0 + s.y1) / 2 - base,
      // Both quarters of a street that crosses the border draw their own pieces, so nothing stands twice.
      spots: () => setsOf(s, id, baysOf(s, base)),
    })));
  },
});
