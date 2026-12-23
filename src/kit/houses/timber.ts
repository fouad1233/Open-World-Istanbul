import type { ModelBuilderApi, Rng, Vec2 } from '@contracts';
import { bayOn } from './bays.ts';
import { stepsHeight } from './doors.ts';
import { row, wallsOn, type Opening } from './facade.ts';
import { bracketRow, cornerBoards, stringCourse } from './ornament.ts';
import { blend, dice, PAINTS, shade } from './palette.ts';
import { chimney, downpipe, satelliteDish } from './rooftop.ts';
import { tiledRoof } from './roofs.ts';
import { face, rectPlan } from './shapes.ts';
import { onSite, type Site } from './site.ts';
import type { WindowOptions } from './windows.ts';

/** What every house of this kit understands. */
export interface HouseOptions {
  /** Footprint: width along the street and depth. The front face lies on z = -d / 2. */
  w?: number;
  d?: number;
  floors?: number;
  color?: string;
  trim?: string;
  joinery?: string;
  /** 0 freshly painted, 1 grey and falling apart. */
  wear?: number;
  seed?: number;
  /** Name of the anchor in front of the main door, such as `door.main`. */
  anchor?: string;
  lamp?: boolean;
}

export interface TimberHouseOptions extends HouseOptions {
  /** `bay` one cumba in the middle, `full` the whole upper part stands out, `side` the bay sits at one side, `none` flat. */
  overhang?: 'bay' | 'full' | 'side' | 'none';
  out?: number;
  shutters?: boolean;
  lattice?: boolean;
  /** Attic room with a gable towards the street. */
  attic?: boolean;
  /** Ground floor of brick or plastered masonry instead of timber. */
  base?: 'timber' | 'brick' | 'plaster' | 'stone';
}

/** Colours of a timber wall for a degree of wear. */
export function timberSkin(rng: Rng, wear: number, color?: string): { mat: string; color: string; trim: string } {
  if (wear > 0.6) {
    const wood = color ?? rng.pick(PAINTS.weathered);
    return { mat: 'wood-weathered', color: wood, trim: shade(wood, 1.18) };
  }
  const paint = color ?? rng.pick(PAINTS.timber);
  return { mat: 'wood-painted', color: blend(paint, '#9a8f7e', wear * 0.6), trim: blend('#f6f2e9', '#b3a793', wear) };
}

/** Boards that lost their paint or were replaced, on a wall face. They stay below and above the windows of each storey. */
export function wornBoards(b: ModelBuilderApi, o: { w: number; storey: number; floors: number; count: number }, rng: Rng): void {
  if (!b.detail) return;
  const board = 0.15;
  for (let i = 0; i < o.count; i++) {
    const l = rng.range(0.4, 1.8);
    const low = rng.chance(0.6);
    const y = o.storey * rng.int(0, o.floors - 1) + board * (low ? rng.int(1, 3) : Math.floor((o.storey - 0.42) / board) + rng.int(0, 1));
    b.mat('wood-weathered', rng.pick(['#a08d78', '#5f5449', '#7d6c5a', '#4a413a']));
    face(b, rng.range(-o.w / 2 + l / 2 + 0.2, o.w / 2 - l / 2 - 0.2), y, -0.006, l, board);
  }
}

/** Timber house of Kuzguncuk, Zeyrek or Süleymaniye: masonry foot, siding, cumba on curved brackets, wide eaves. */
export function timberHouse(b: ModelBuilderApi, o: TimberHouseOptions = {}): void {
  onSite(b, (s) => timberOn(s, o));
}

function timberOn(s: Site, o: TimberHouseOptions): void {
  const { b } = s;
  const rng = dice(b, o.seed);
  const [w, d, floors] = [o.w ?? 7, o.d ?? 9, o.floors ?? 3];
  const wear = o.wear ?? 0.1;
  const old = wear > 0.6;
  const skin = timberSkin(rng, wear, o.color);
  const trim = o.trim ?? skin.trim;
  const joinery = o.joinery ?? (old ? shade(skin.color, 0.7) : rng.pick(PAINTS.joinery));
  const overhang = o.overhang ?? rng.pick(['bay', 'full', 'side'] as const);
  const out = o.out ?? (overhang === 'full' ? 0.65 : 0.85);
  const shutters = o.shutters ?? (!old && rng.chance(0.4));
  const lattice = o.lattice ?? (old && rng.chance(0.6));
  const steps = 5, foot = stepsHeight(steps), ground = 3.1, upper = 3.15;
  const base = o.base ?? rng.pick(['timber', 'brick', 'plaster', 'timber'] as const);
  const masonry = { timber: skin.mat, brick: 'brick-old', plaster: 'plaster-worn', stone: 'rubble-wall' }[base];
  const y1 = foot + ground, H = y1 + upper * (floors - 1);

  const win: WindowOptions = {
    w: 0.92, h: 1.8, bars: 'sash', trim: old ? 'board' : 'hood', trimColor: trim, frame: old ? shade(skin.color, 0.8) : trim,
    shutters: shutters ? 'louver' : 'none', shutterColor: joinery, lattice,
  };
  const low: WindowOptions = { ...win, shutters: 'none', lattice: false, grille: 'belly', trim: 'board', h: 1.7 };

  // Foot, then the ground floor: the door stands on top of the foot, five steps above the street.
  const plan = rectPlan(w, d);
  const doorSide = rng.chance(0.5) ? 1 : -1;
  const dx = overhang === 'bay' && w > 6 ? 0 : doorSide * (w / 2 - 1.15);
  const gaps = ([[dx + 0.95, w / 2 - 0.1], [-w / 2 + 0.1, dx - 0.95]] as const).flatMap(([from, to]) => {
    const n = Math.floor((to - from) / 1.45);
    return Array.from({ length: n }, (_, k) => from + ((k + 0.5) * (to - from)) / n);
  });
  const cellar: WindowOptions = { w: 0.7, h: 0.4, trim: 'none', bars: 'none', grille: 'bars', frame: '#4a4640' };
  wallsOn(s, plan, { h: foot, mat: base === 'brick' ? 'brick-old' : base === 'timber' && !old ? 'brick' : 'rubble-wall' }, rng, (_, i) => (i === 0 ? gaps.map((x) => ({ x, y: 0.2, window: cellar })) : []));
  const tint = base === 'timber' ? skin.color : base === 'plaster' ? blend(skin.color, '#e8dcc4', 0.5) : undefined;
  b.at({ y: foot }, () => {
    wallsOn(s, plan, { h: ground, mat: masonry, color: tint }, rng, (e, i) => {
      if (i !== 0) return row(2, e.length, 0.8, { ...low, grille: 'bars' });
      const main: Opening = { x: dx, y: 0, door: { w: 1.25, h: 2.6, style: 'panel', color: joinery, trim: 'board', trimColor: trim, steps, rail: true, lamp: o.lamp ?? rng.chance(0.5), anchor: o.anchor } };
      return [main, ...gaps.map((x): Opening => ({ x, y: 0.75, window: low }))];
    });
    if (base === 'timber') cornerBoards(b, { plan, h: ground, color: trim });
  });
  b.at(0, foot - 0.1, 0, () => stringCourse(b, { plan, h: 0.14, out: 0.05, mat: base === 'timber' ? 'white' : 'limestone', color: base === 'timber' ? trim : undefined }));
  b.collideBox(w, H, d);

  // Upper storeys.
  const deep = overhang === 'full' ? out : 0;
  const upperPlan: Vec2[] = [[w / 2, -d / 2 - deep], [-w / 2, -d / 2 - deep], [-w / 2, d / 2], [w / 2, d / 2]];
  const bayW = overhang === 'bay' ? Math.min(w * 0.5, 3.6) : Math.min(w * 0.45, 3);
  const bayX = overhang === 'side' ? -doorSide * (w / 2 - bayW / 2 - 0.12) : 0;
  const hasBay = overhang === 'bay' || overhang === 'side';
  b.at({ y: y1 }, () => {
    wallsOn(s, upperPlan, { h: upper * (floors - 1), mat: skin.mat, color: skin.color, thickness: 0.18 }, rng, (e, i) => {
      const list: Opening[] = [];
      for (let f = 0; f < floors - 1; f++) {
        const y = f * upper + 0.75;
        if (i === 0) {
          if (!hasBay) list.push(...row(Math.max(2, Math.floor(e.length / 1.5)), e.length, y, win));
          else for (const [from, to] of [[bayX + bayW / 2, w / 2], [-w / 2, bayX - bayW / 2]] as const) {
            const n = Math.floor((to - from - 0.15) / (shutters ? 1.95 : 1.3));
            for (let k = 0; k < n; k++) list.push({ x: from + ((k + 0.5) * (to - from)) / n, y, window: win });
          }
        } else list.push(...row(i === 2 ? Math.max(2, Math.floor(e.length / 2.2)) : 2, e.length, y, { ...win, shutters: 'none', trim: 'board', lattice: false }));
      }
      return list;
    });
    cornerBoards(b, { plan: upperPlan, h: upper * (floors - 1), color: trim });
    for (let f = 0; f < floors - 1; f++) b.at(0, f * upper - 0.06, 0, () => stringCourse(b, { plan: upperPlan, h: 0.2, out: 0.06, mat: 'white', color: trim }));
    if (wear > 0.25) for (const [ry, z, l] of [[0, -d / 2 - deep, w], [-Math.PI / 2, w / 2, d], [Math.PI / 2, w / 2, d]] as const) {
      b.at({ x: ry === 0 ? 0 : -Math.sign(ry) * z, z: ry === 0 ? z : 0, ry }, () => wornBoards(b, { w: l, storey: upper, floors: floors - 1, count: Math.round(wear * 26) }, rng));
    }
    if (hasBay) b.at({ x: bayX, z: -d / 2 }, () => bayOn(s, {
      w: bayW, h: upper, floors: floors - 1, depth: out, mat: skin.mat, color: skin.color, trimColor: trim, window: { ...win, shutters: 'none' },
      side: 1, brackets: 'curved', roof: o.attic ? 'flat' : 'none',
    }, rng));
    else if (deep) {
      b.mat('white', shade(trim, 0.85)).quad([w / 2, 0, -d / 2 - deep], [w / 2, 0, -d / 2], [-w / 2, 0, -d / 2], [-w / 2, 0, -d / 2 - deep]);
      b.at({ z: -d / 2 }, () => bracketRow(b, { w: w - 0.1, n: Math.max(3, Math.round(w / 1.5) + 1), out: deep, color: trim }));
    }
  });

  // Roof. Over a bay the eaves simply run on, wide enough to cover it.
  const eave = hasBay ? out + 0.45 : 0.75;
  b.at({ y: H, z: -deep / 2 }, () => {
    tiledRoof(b, { w, d: d + deep, eave, old: old || rng.chance(0.4), soffit: trim });
    b.at(w * 0.22, 1.7, d * 0.12, () => chimney(b, { h: 1.3 }));
    if (o.attic) b.at({ y: 0.15, z: -(d + deep) / 2 + 0.6 }, () => attic(s, skin, trim, win, Math.min(3.4, w * 0.5), rng));
  });
  if (rng.chance(0.5)) b.at(w / 2 - 0.28, 0, -d / 2 - deep, () => (deep ? undefined : downpipe(b, { h: H })));
  if (!old && rng.chance(0.35)) b.at({ x: -w * 0.3, y: H + 0.9, z: d * 0.2, ry: Math.PI * 0.9 }, () => satelliteDish(b));
}

/** Little house on the roof with a gable, as wide as the bay below. */
function attic(s: Site, skin: { mat: string; color: string }, trim: string, win: WindowOptions, w: number, rng: Rng): void {
  const { b } = s;
  const [h, d] = [2.5, 4];
  b.at({ z: d / 2 }, () => {
    wallsOn(s, rectPlan(w, d), { h, mat: skin.mat, color: skin.color, thickness: 0.15 }, rng, (_, i) => (i === 0 ? row(2, w, 0.5, { ...win, h: 1.5, trim: 'board', shutters: 'none' }) : []));
    cornerBoards(b, { plan: rectPlan(w, d), h, color: trim });
    b.at(0, h, 0, () => tiledRoof(b, { w, d, kind: 'gable', ridge: 'z', eave: 0.45, h: w * 0.34, soffit: trim, gableMat: skin.mat, gableColor: skin.color }));
  });
}

