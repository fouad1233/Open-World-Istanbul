/**
 * The Grand Bazaar as one quarter of its real street plan: vaulted and painted streets, lit shop fronts by trade, tiled roofs, the two
 * bedestens with their lead domes and the stone gates. Model frame: +X east, +Z south (heading 0), y = 0 at the lowest street of the quarter.
 */
import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { bazaarRoof } from '@kit/ottoman/index.ts';
import { GATES, STREETS } from './streets.ts';

export interface Seg { kind: number; half: number; x0: number; z0: number; y0: number; ux: number; uz: number; len: number; y1: number }

export const SEGMENTS: readonly Seg[] = STREETS.flatMap(([kind, half, pts]) => pts.slice(1).map((q, i) => {
  const [x0, z0, y0] = pts[i]!, len = Math.hypot(q[0] - x0, q[1] - z0) || 0.01;
  return { kind, half, x0, z0, y0, y1: q[2], len, ux: (q[0] - x0) / len, uz: (q[1] - z0) / len };
}));

/** Middle of each quarter in the frame of `streets.ts`; a street piece belongs to the quarter its middle lies in. */
export const QUARTERS = { nw: [-80, -65], ne: [80, -65], sw: [-80, 65], se: [80, 65] } as const;
export type QuarterId = keyof typeof QUARTERS;

export const quarterOf = (x: number, z: number): QuarterId => (z < 0 ? (x < 0 ? 'nw' : 'ne') : x < 0 ? 'sw' : 'se');
const mine = (id: QuarterId): Seg[] => SEGMENTS.filter((s) => quarterOf(s.x0 + (s.ux * s.len) / 2, s.z0 + (s.uz * s.len) / 2) === id);
export const baseOf = (id: QuarterId): number => Math.floor(Math.min(...mine(id).flatMap((s) => [s.y0, s.y1])));

/** Is a point inside the walking room of a street other than `own`? */
export function inCorridor(x: number, z: number, own: Seg): boolean {
  // the way up to a gate stays open: 14 m out of it
  for (const [gx, gz, , ry, half] of GATES) {
    const ox = -Math.sin(ry), oz = -Math.cos(ry), t = (x - gx) * ox + (z - gz) * oz;
    if (t > -1 && t < 14 && Math.abs((x - gx) * oz - (z - gz) * ox) < half + 0.6) return true;
  }
  return SEGMENTS.some((s) => {
    if (s === own) return false;
    const t = Math.max(0, Math.min(s.len, (x - s.x0) * s.ux + (z - s.z0) * s.uz));
    return Math.hypot(x - s.x0 - s.ux * t, z - s.z0 - s.uz * t) < s.half + 0.2;
  });
}

/** Depth of the shops on one side: half way to the next street, 3.4 m where there is none, 0 where a street crosses. */
function shopDepth(s: Seg, at: number, side: number): number {
  for (let t = 0.4; t <= 6.8; t += 0.8) {
    const off = side * (s.half + t);
    if (inCorridor(s.x0 + s.ux * at + s.uz * off, s.z0 + s.uz * at - s.ux * off, s)) return t < 1 ? 0 : Math.min(3.4, t / 2 + 0.2);
  }
  return 3.4;
}

const SHOWCASE = ['#7a0f1c', '#ffe3b8', '#fff0dc', '#ffbe66', '#f2d2a4'];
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

function goods(b: ModelBuilderApi, kind: number, x: number, side: number, long: number): void {
  const inner = x - side * 0.06;
  if (kind === 0) for (let j = 0; j < 3; j++) {
    b.mat('metal-plate', '#e0a81e').box(0.04, 0.05, long - 0.3, { x: inner, y: 1.22 + j * 0.45 });
    for (let k = 0; k < 4; k++) b.mat('led-amber', '#ffc93c').box(0.04, 0.16, 0.2, { x: inner, y: 1.3 + j * 0.45, z: (k - 1.5) * long * 0.22 });
  } else if (kind === 1) for (let k = -1; k <= 1; k++) {
    const c = CLOTH[Math.floor(b.random() * CLOTH.length)]!, z = k * (long / 3);
    b.mat('fabric', c).box(0.05, 2, long / 3 - 0.08, { x: x - side * 0.1, y: 0.75, z });
    b.mat('fabric', '#e8d8b0').box(0.06, 0.9, long / 3 - 0.5, { x: x - side * 0.11, y: 1.3, z });
    b.mat('fabric', c).box(0.07, 0.35, long / 3 - 0.75, { x: x - side * 0.12, y: 1.58, z });
  } else if (kind === 3) for (let k = 0; k < 7; k++) {
    const glass = ['led-amber', 'led-red', 'led-blue', 'led-green', 'led-amber'][Math.floor(b.random() * 5)]!;
    b.mat(glass).box(0.2, 0.24, 0.2, { x: x - side * (0.2 + b.random() * 0.15), y: 1.85 + b.random() * 1, z: (b.random() - 0.5) * (long - 0.3), ry: 0.8 });
  } else for (let j = 0; j < 2; j++) for (let k = 0; k < 4; k++) {
    const c = kind === 4 ? ['#6b3a1f', '#8c5a2b', '#3d2517', '#a4713f'][(j + k) % 4]! : CLOTH[Math.floor(b.random() * CLOTH.length)]!;
    b.mat('fabric', c).box(0.12, kind === 4 ? 0.34 : 0.6, long / 4 - 0.12, { x: inner, y: 1.15 + j * 0.8, z: (k - 1.5) * (long / 4.3) });
  }
}

/** One bay of a shop front, `side` = ±1 across the street. */
function front(b: ModelBuilderApi, s: Seg, side: number, long: number, outer: boolean, depth: number): void {
  const x = side * (s.half + 0.22);
  b.mat('limestone').box(0.3, SPRING - 0.5, 0.34, { x: side * (s.half + 0.12), z: -long / 2 + 0.17 });
  b.mat('led-white', SHOWCASE[s.kind]!).box(0.05, 1.8, long - 0.5, { x: x + side * 0.02, y: 0.95, z: 0.1 });
  b.mat('wood-dark').box(0.34, 0.92, long - 0.4, { x: side * (s.half + 0.14), z: 0.1 });
  goods(b, s.kind, x, side, long - 0.4);
  b.mat('wood-painted', BOARD[Math.floor(b.random() * BOARD.length)]!).box(0.12, 0.5, long - 0.34, { x: side * (s.half + 0.14), y: 2.82, z: 0.1 });
  if (b.random() < 0.08) b.sign(SIGNS[s.kind]![Math.floor(b.random() * 3)]!, long - 0.6, 0.38, { x: side * (s.half + 0.06), y: 2.88, z: 0.1, ry: (side * Math.PI) / 2, background: '#2a160c', color: '#f4cd6a' });
  b.mat('plaster', '#e8bd5c').box(0.16, SPRING - 3.3, long, { x: side * (s.half + 0.22), y: 3.3 });
  if (outer) {
    const back = side * (s.half + depth + 0.03);
    b.mat('window').box(0.05, 1.7, long - 1, { x: back, y: 0.9 });
    b.mat('fabric', CLOTH[Math.floor(b.random() * CLOTH.length)]!).box(0.8, 0.08, long - 0.6, { x: back + side * 0.4, y: 2.8 });
  }
}

/** Painted pointed vault over one bay: cream ceiling, red spring line, blue ridge band, high windows that let the day in. */
function vault(b: ModelBuilderApi, half: number, long: number, rib: boolean): void {
  const w = half + 0.3, crown = SPRING + half * 0.78, knee = SPRING + half * 0.56;
  for (const s of [1, -1]) {
    b.mat('plaster', '#f1e2bd');
    slab(b, s * w, SPRING, s * half * 0.68, knee, long, 0.12);
    slab(b, s * half * 0.68, knee, 0, crown, long, 0.12);
    b.mat('plaster', '#a8402f').box(0.12, 0.2, long, { x: s * (w - 0.12), y: SPRING - 0.12 });
    b.mat('led-white', '#cfe4ff');
    slab(b, s * half * 0.55, knee + half * 0.04 - 0.1, s * half * 0.3, knee + half * 0.13 - 0.1, 0.8, 0.02);
    b.mat('plaster', '#2f5f8a');
    slab(b, s * half * 0.2, crown - half * 0.07 - 0.09, 0, crown - 0.09, long, 0.02);
    if (rib) {
      b.mat('plaster', '#c2543a');
      slab(b, s * (w - 0.08), SPRING - 0.1, s * half * 0.66, knee - 0.14, 0.42, 0.14, -long / 2 + 0.2);
      b.mat('plaster', '#efd9a2');
      slab(b, s * half * 0.66, knee - 0.14, 0, crown - 0.14, 0.42, 0.14, -long / 2 + 0.2);
    }
  }
}

/** Two tiled pitches over a piece of street. */
function roof(b: ModelBuilderApi, half: number, long: number): void {
  b.mat('roof-tile-old', ['#9a5640', '#8a4d3b', '#a4634a'][Math.floor(b.random() * 3)]!);
  for (const s of [1, -1]) slab(b, s * (half + 0.6), MASS, 0, SPRING + half * 0.78 + 0.6, long, 0.12);
}

/** Shop rooms as solid blocks from the ground of the quarter to the eaves, merged over equal bays. */
function masses(b: ModelBuilderApi, s: Seg, base: number, depths: readonly number[], side: number, long: number): void {
  for (let i = 0, j = 0; i < depths.length; i = j) {
    for (j = i + 1; j < depths.length && Math.abs(depths[j]! - depths[i]!) < 0.3; j++);
    const d = depths[i]!;
    if (d < 0.5) continue;
    const at = ((i + j) / 2) * long, top = s.y0 + ((s.y1 - s.y0) * at) / s.len - base + MASS, run = (j - i) * long;
    const x = s.x0 + s.ux * at, z = s.z0 + s.uz * at, off = side * (s.half + 0.3 + (d - 0.3) / 2), [cx, cz] = QUARTERS[quarterOf(s.x0 + (s.ux * s.len) / 2, s.z0 + (s.uz * s.len) / 2)];
    b.at({ x: x + s.uz * off - cx, z: z - s.ux * off - cz, ry: Math.atan2(s.ux, s.uz) }, () => {
      b.solid(() => b.mat('plaster', '#d9bd8c').box(d - 0.3, top, run, { skip: 'bt' }));
      b.mat('roof-tile-old', '#93533e').box(d + 0.1, 0.14, run, { y: top - 0.1 });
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
  let bay = 0, lamps = 0;
  for (const s of mine(id)) {
    const ry = Math.atan2(s.ux, s.uz), yAt = (at: number): number => s.y0 + ((s.y1 - s.y0) * at) / s.len - base;
    const place = (at: number, y: number, fn: () => void): void => { b.at({ x: s.x0 + s.ux * at - cx, y, z: s.z0 + s.uz * at - cz, ry }, fn); };
    if (lod === 2) {
      if (s.len >= 6) place(s.len / 2, 0, () => void b.mat('roof-tile-old', '#94543f').box(s.half * 2 + 4, yAt(s.len / 2) + SPRING + s.half * 0.78 + 0.6, s.len, { skip: 'b' }));
      continue;
    }
    const n = Math.max(1, Math.ceil(s.len / (lod ? 9 : 5.8))), long = s.len / n;
    const depths = [1, -1].map((side) => Array.from({ length: n }, (_, i) => shopDepth(s, (i + 0.5) * long, side)));
    [1, -1].forEach((side, k) => masses(b, s, base, depths[k]!, side, long));
    if (lod) {
      place(s.len / 2, yAt(s.len / 2), () => roof(b, s.half, s.len));
      continue;
    }
    for (let i = 0; i < n; i++, bay++) {
      place((i + 0.5) * long, yAt((i + 0.5) * long), () => {
        vault(b, s.half, long, bay % 2 === 0);
        roof(b, s.half, long);
        [1, -1].forEach((side, k) => { if (long >= 1.8 && depths[k]![i]! >= 0.5) front(b, s, side, long, depths[k]![i]! > 3.3, depths[k]![i]!); });
        if (bay % 3 === 1) {
          b.mat('metal-painted', '#3a3128').box(0.03, 0.9, 0.03, { y: SPRING + s.half * 0.78 - 1 });
          b.mat('led-amber', '#ffc46a').box(0.34, 0.45, 0.34, { y: SPRING + s.half * 0.78 - 1.4, ry: 0.8 });
          if (bay % 24 === 1 && lamps++ < 12) b.light([0, 3.3, 0], { color: '#ffc57a', intensity: 40, range: 13 });
        }
        if (bay % 17 === 5) b.anchor('lean.1', [s.half - 0.5, 0, 0], Math.PI / 2);
      });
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

export const bazaarQuarter = (id: QuarterId): LandmarkBuilder => ({ build: (b) => bazaar(b, id) });
