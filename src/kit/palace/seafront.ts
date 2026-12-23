import type { ModelBuilderApi } from '@contracts';
import { type Parts, withParts } from '../ottoman/parts.ts';
import { type Order } from './columns.ts';
import { atticWall, entablature, pediment, urn } from './entablature.ts';
import { palaceBlock, palaceFront, storeyFeet, type PalaceSide, type PalaceStorey } from './front.ts';
import { sunburst } from './relief.ts';
import { templePortico } from './portico.ts';
import { grandStairs, stairsDepth } from './stairs.ts';
import { MASONRY, type Masonry } from './stone.ts';

/** One pavilion or wing of a long front, from left to right as seen from the water. */
export interface FrontSection {
  w: number;
  bays: number;
  /** How far it stands before the line of the front. */
  out?: number;
  /** Extra height of every storey above the basement, as a factor. */
  tall?: number;
  /** Changes to storeys, counted from the ground. */
  storeys?: ReadonlyArray<Partial<PalaceStorey> | undefined>;
  /** Stands on the roof edge: closed attic, pediment or sunburst between urns. */
  top?: 'attic' | 'pediment' | 'crest';
  /** Columns before the middle bays, with stairs to the quay. */
  portico?: { w: number; columns: number };
  /** Depth when it differs from the palace. */
  depth?: number;
}

export interface SeafrontOptions {
  sections: readonly FrontSection[];
  storeys: readonly PalaceStorey[];
  depth: number;
  stone?: Masonry;
  crownHeight?: number;
  urns?: number;
  roofHeight?: number;
}

const COLUMNS: Order = 'corinthian';
/** Storeys of Dolmabahçe: cellar, high ground floor and state floor. */
const DOLMABAHCE: readonly PalaceStorey[] = [
  { h: 3.2, window: { kind: 'grille', w: 1.2, h: 1.1 }, sill: 1, course: 0.4 },
  { h: 6.7, window: { kind: 'garland', w: 1.45, h: 3 }, sill: 1.1, course: 0.8, between: 'pilaster', order: 'composite' },
  { h: 6.9, window: { kind: 'arched', w: 1.45, h: 3.4 }, sill: 1.1, course: 1.3, grand: true, between: 'pilaster', order: COLUMNS },
];
const PAIRS: FrontSection['storeys'] = [undefined, { between: 'pair', window: { kind: 'pediment', w: 1.5, h: 3 } }, { between: 'pair' }];
const wing = (mirror: boolean): FrontSection[] => {
  const w: FrontSection[] = [
    { w: 23, bays: 5, out: 4, storeys: PAIRS, top: 'crest' }, { w: 16, bays: 5 },
    { w: 31, bays: 7, out: 5.5, storeys: PAIRS, top: 'attic', portico: { w: 12, columns: 4 } },
    { w: 16, bays: 5 }, { w: 23, bays: 5, out: 4, storeys: PAIRS, top: 'crest' },
  ];
  return mirror ? w.reverse() : w;
};

/** Measured fronts; sections add up to the real lengths. */
export const SEAFRONTS = {
  /** 285 m: the men's wing, the Ceremonial Hall and the harem. */
  dolmabahce: {
    depth: 34, storeys: DOLMABAHCE, stone: MASONRY.dolmabahce, urns: 2, crownHeight: 1.25, roofHeight: 3.4,
    sections: [...wing(false), { w: 10, bays: 3, out: -3 }, {
      w: 47, bays: 7, out: 6, tall: 1.32, depth: 46, top: 'attic', portico: { w: 19, columns: 6 },
      storeys: [undefined, { between: 'pair', window: { kind: 'arched', w: 2.2, h: 5.1 } }, { between: 'pair', window: { kind: 'triple', w: 3.2, h: 4.3 } }],
    }, { w: 10, bays: 3, out: -3 }, ...wing(true)],
  },
  /** 126 m: framed Moorish arches, red shafts. */
  ciragan: {
    depth: 40, stone: MASONRY.ciragan, urns: 1, crownHeight: 1.2, roofHeight: 3,
    storeys: [
      { h: 3, window: { kind: 'grille', w: 1.2, h: 1.1 }, sill: 0.9, course: 0.4 },
      { h: 6, window: { kind: 'moorish', w: 1.4, h: 3.2 }, sill: 0.9, course: 0.7, between: 'pilaster', order: 'moorish' },
      { h: 6, window: { kind: 'moorish', w: 1.4, h: 3.2 }, sill: 0.9, course: 1.2, grand: true, between: 'pilaster', order: 'moorish' },
    ],
    sections: (() => {
      const pair: FrontSection['storeys'] = [undefined, { between: 'pair' }, { between: 'pair', window: { kind: 'triple', w: 2.6, h: 3.4, order: 'moorish' } }];
      const side = { w: 25, bays: 6, out: 3, storeys: pair, top: 'crest' } as const, link = { w: 21, bays: 7 };
      return [side, link, { w: 34, bays: 7, out: 5, tall: 1.12, storeys: pair, top: 'attic', portico: { w: 14, columns: 6 } }, link, side];
    })(),
  },
  /** 65 m: two storeys over a high cellar. */
  beylerbeyi: {
    depth: 42, stone: MASONRY.beylerbeyi, urns: 0, crownHeight: 1.3, roofHeight: 2.6,
    storeys: [
      { h: 2.8, window: { kind: 'grille', w: 1.2, h: 1 }, sill: 0.9, course: 0.35, rustic: true },
      { h: 6, window: { kind: 'segment', w: 1.5, h: 3 }, sill: 0.9, course: 0.7, between: 'none' },
      { h: 6, window: { kind: 'arched', w: 1.5, h: 3.2 }, sill: 0.9, course: 1.1, grand: true, between: 'none' },
    ],
    sections: (() => {
      const side: FrontSection = { w: 20, bays: 4, out: 2.5, storeys: [undefined, { between: 'column', order: 'tuscan' }, { between: 'column', order: 'composite' }] };
      return [side, { w: 25, bays: 5, storeys: [undefined, { between: 'pilaster' }, { between: 'pilaster', window: { kind: 'triple', w: 2.7, h: 3.4 } }], top: 'crest' }, side];
    })(),
  },
} as const satisfies Record<string, SeafrontOptions>;

/** Long palace on the water: pavilions and wings of one front, with porticoes, attics, urns and lead roofs. Front line at z = 0, land behind it, centred in x. */
export function seafrontPalace(b: ModelBuilderApi, o: SeafrontOptions, shared?: Parts): void {
  const total = o.sections.reduce((s, q) => s + q.w, 0), stone = o.stone ?? MASONRY.dolmabahce;
  withParts(b, shared, (parts) => {
    let x = total / 2;
    o.sections.forEach((s, i) => {
      const out = s.out ?? 0, depth = (s.depth ?? o.depth) + out, neighbour = (k: number): number => o.sections[k] ? o.sections[k]!.out ?? 0 : -Infinity;
      const storeys = o.storeys.map((q, k): PalaceStorey => {
        const own = { ...q, ...s.storeys?.[k] }, f = k > 0 ? s.tall ?? 1 : 1, w = own.window;
        return f === 1 ? own : { ...own, h: own.h * f, window: w && w === q.window ? { ...w, w: w.w * f, h: w.h * f } : w };
      });
      const flank = (k: number): PalaceSide | false => (neighbour(k) === -Infinity ? { bays: Math.round(depth / 4) } : false);
      parts.at(b, { x: x - s.w / 2, z: depth / 2 - out }, () => {
        palaceBlock(b, { w: s.w, d: depth, storeys, stone, front: { bays: s.bays }, left: flank(i - 1), right: flank(i + 1), back: { bays: Math.round(s.w / 4.4), plain: true }, crown: 'balustrade', crownHeight: o.crownHeight, urns: o.urns, roofHeight: (o.roofHeight ?? 3) * (s.tall ? 1.25 : 1) }, parts);
        returns(b, parts, s, storeys, out, neighbour(i - 1), neighbour(i + 1), depth, stone);
        parts.at(b, { x: 0, z: -depth / 2 }, () => crownPiece(b, parts, s, storeys, depth, stone));
      });
      // Lamps at the foot of every section light the front after dark.
      b.light([x - s.w / 2, 0.8, -out - 4], { color: '#ffd9a3', intensity: 900, range: 34, when: 'night', direction: [0, 0.9, 0.5], angle: 1 });
      x -= s.w;
    });
  });
}

/** Sides of a projecting section that show beside its lower or receding neighbours: one window axis where there is room. */
function returns(b: ModelBuilderApi, parts: Parts, s: FrontSection, storeys: readonly PalaceStorey[], out: number, left: number, right: number, depth: number, stone: Masonry): void {
  for (const [side, other] of [[1, left], [-1, right]] as const) {
    const room = out - other;
    if (!Number.isFinite(room) || room < 0.5 || b.lod === 2) continue;
    const plain = storeys.map((q): PalaceStorey => ({ ...q, between: 'none', course: 0, h: q.h, window: q.window && room > 3.4 ? { ...q.window, w: Math.min(q.window.w, 1.45), kind: q.window.kind === 'triple' ? 'arched' : q.window.kind } : null }));
    parts.at(b, { x: (side * s.w) / 2, z: -depth / 2 + room / 2, ry: (-side * Math.PI) / 2 }, () => palaceFront(b, { w: room, bays: 1, storeys: plain, stone, courses: false }, parts));
  }
}


function crownPiece(b: ModelBuilderApi, parts: Parts, s: FrontSection, storeys: readonly PalaceStorey[], depth: number, stone: Masonry): void {
  const feet = storeyFeet(storeys), top = feet[feet.length - 1]!, floor = feet[1]!;
  if (s.portico) {
    const upper = storeys[1]!, h = upper.h - (upper.course ?? 0.6) - 0.05, d = 3.4;
    parts.at(b, { x: 0, z: -d }, () => {
      templePortico(b, { w: s.portico!.w, d, columns: s.portico!.columns, h, floor, entablature: upper.course ?? 0.8, gable: 'terrace', order: storeys[2]?.order === 'moorish' || upper.order === 'moorish' ? 'moorish' : 'composite', stone }, parts);
      grandStairs(b, { w: s.portico!.w * 0.62, h: floor, tread: 0.34, stone: stone.trim });
    });
    b.anchor('door.main', [0, 0, -d - stairsDepth(floor, 0.34) - 1]);
  }
  if (s.top === 'attic') b.at(0, top, 1.2, () => {
    const w = s.w * 0.62, h = s.tall && s.tall > 1.2 ? 5 : 3.2;
    atticWall(b, { w, h, d: depth * 0.7, bays: s.bays - 2, stone: stone.trim, wall: stone.wall });
    b.mat('lead').roof('hip', w, depth * 0.7, h * 0.7, { y: h, z: depth * 0.35, overhang: 0.2 });
    if (b.lod === 2) return;
    b.at(0, h - 0.02, -0.1, () => { pediment(b, { w: w * 0.42, kind: 'segment', depth: 0.5, stone: stone.trim, wall: stone.wall }); });
    b.at(0, h * 0.55, -0.12, () => sunburst(b, { r: h * 0.24, sprays: true, stone: stone.trim }));
  });
  if (s.top === 'pediment') b.at(0, top, -0.2, () => pediment(b, { w: s.w * 0.6, relief: true, stone: stone.trim, wall: stone.wall }));
  if (s.top === 'crest' && b.lod < 2) b.at(0, top, 0.1, () => {
    // Raised middle of the balustrade with the sultan's sun.
    const w = s.w * 0.24;
    b.mat(stone.wall.mat, stone.wall.tint).box(w, 2.2, 0.6, { z: 0.1, skip: 'b' });
    b.at(0, 2.2, -0.2, () => { entablature(b, { w, h: 0.35, kind: 'course', stone: stone.trim }); b.at(0, 0.35, 0, () => pediment(b, { w: w * 1.05, kind: 'segment', depth: 0.5, stone: stone.trim, wall: stone.wall })); });
    b.at(0, 1.15, -0.2, () => sunburst(b, { r: 0.72, sprays: true, stone: stone.trim }));
    for (const x of [1, -1]) b.at(x * (w / 2 + 0.55), 1.3, 0.1, () => urn(b, { h: 1.8, stone: stone.trim }));
  });
}
