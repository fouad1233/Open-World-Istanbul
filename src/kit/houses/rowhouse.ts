import type { ModelBuilderApi } from '@contracts';
import { bayOn } from './bays.ts';
import { balconyOn, clutterOn } from './balconies.ts';
import { stepsHeight } from './doors.ts';
import { row, wallsOn, type Opening } from './facade.ts';
import { cornice, medallion, pilaster, quoins, stringCourse } from './ornament.ts';
import { blend, dice, PAINTS, shade } from './palette.ts';
import { chimney, downpipe, laundryLine, satelliteDish } from './rooftop.ts';
import { flatRoof, tiledRoof } from './roofs.ts';
import { rectPlan } from './shapes.ts';
import { shopfront } from './shopfront.ts';
import { onSite, type Site } from './site.ts';
import type { HouseOptions } from './timber.ts';
import type { WindowOptions } from './windows.ts';

export interface RowHouseOptions extends HouseOptions {
  /** Brick front instead of paint. */
  brick?: boolean;
  /** Closed bay over the door side, over the whole width or none. */
  bay?: 'wide' | 'narrow' | 'none';
  /** Shop instead of windows on the ground floor; a string is its name. */
  shop?: boolean | string;
  roof?: 'parapet' | 'tile';
  /** Washing line in front of an upper floor. */
  laundry?: boolean;
}

/** Narrow masonry row house of Balat and Fener: cellar windows, steps, arched door, bay on stone consoles, coloured plaster. */
export function rowHouse(b: ModelBuilderApi, o: RowHouseOptions = {}): void {
  onSite(b, (s) => rowHouseOn(s, o));
}

function rowHouseOn(s: Site, o: RowHouseOptions): void {
  const { b } = s;
  const rng = dice(b, o.seed);
  const [w, d, floors] = [o.w ?? 5.2, o.d ?? 10, o.floors ?? 3];
  const wear = o.wear ?? 0.25;
  const brick = o.brick ?? rng.chance(0.25);
  const color = brick ? (o.color ?? '#a8604a') : blend(o.color ?? rng.pick(PAINTS.balat), '#a89f90', wear * 0.4);
  const mat = brick ? 'brick' : wear > 0.5 ? 'plaster-worn' : 'plaster';
  const trim = o.trim ?? blend(rng.pick(['#f2ecdf', '#e8dcc4', '#efe6d6']), '#a39a8a', wear * 0.5);
  const joinery = o.joinery ?? rng.pick(PAINTS.joinery);
  const bayKind = o.bay ?? rng.pick(['wide', 'narrow', 'narrow', 'none'] as const);
  const laundry = o.laundry ?? rng.chance(0.3);
  const shapeUp = rng.pick(['rect', 'rect', 'segmental'] as const);
  const trimKind = shapeUp === 'segmental' ? 'keystone' as const : rng.pick(['hood', 'pediment', 'keystone'] as const);
  const lamp = o.lamp ?? rng.chance(0.35);
  const topRoof = o.roof ?? (rng.chance(0.55) ? 'parapet' : 'tile');
  const [pots, dish, ends] = [rng.chance(0.35), rng.chance(0.4), rng.chance(0.4)];
  const steps = o.shop ? 1 : rng.int(3, 5);
  const foot = stepsHeight(steps), ground = o.shop ? 3.7 : 3.2, upper = 3.2;
  const side = rng.chance(0.5) ? 1 : -1;
  const y1 = foot + ground, H = y1 + upper * (floors - 1);

  const win: WindowOptions = { w: 0.9, h: 1.85, shape: shapeUp, bars: rng.pick(['sash', 'cross'] as const), trim: trimKind, trimColor: trim, frame: rng.pick(['#f3efe6', '#f3efe6', '#6b4a32', '#3f5a52']), flowers: pots };
  const low: WindowOptions = { ...win, h: 1.7, shape: 'segmental', trim: 'keystone', grille: 'belly', flowers: false };
  const cellar: WindowOptions = { w: 0.62, h: Math.max(0.25, foot - 0.35), trim: 'none', bars: 'none', grille: 'bars' };

  const plan = rectPlan(w, d);
  const dx = side * (w / 2 - 0.95);
  const rest = w - 1.75;
  const n = Math.max(1, Math.round(rest / 1.35));
  const xs = Array.from({ length: n }, (_, k) => side * (w / 2 - 1.7 - ((k + 0.5) * rest) / n));
  const back = (e: { length: number }, i: number, y: number): Opening[] => (i === 2 ? row(2, e.length, y, { ...win, trim: 'sill', flowers: false }) : []);

  wallsOn(s, plan, { h: foot, mat: 'ashlar-rough', color: '#b5a88f' }, rng, (_, i) => (i === 0 && !o.shop && foot > 0.5 ? xs.map((x) => ({ x, y: 0.16, window: cellar })) : []));
  const shopW = rest + 0.1, shopX = -side * (w / 2 - shopW / 2 - 0.12);
  s.within({ y: foot }, () => wallsOn(s, plan, { h: ground, mat, color }, rng, (e, i) => {
    if (i !== 0) return back(e, i, 0.8);
    const main: Opening = { x: dx, y: 0, door: { w: 1.1, h: 2.75, shape: rng.chance(0.6) ? 'round' : 'rect', style: rng.chance(0.75) ? 'panel' : 'iron-glass', color: joinery, trim: 'stone', trimColor: trim, steps, rail: steps > 3, lamp, anchor: o.anchor } };
    return o.shop ? [main, { x: shopX, y: -foot + foot, hole: { w: shopW - 0.1, h: 2.9 } }] : [main, ...xs.map((x): Opening => ({ x, y: 0.75, window: low }))];
  }));
  if (o.shop) b.at(shopX, foot, -d / 2, () => shopfront(b, { w: shopW, h: 3.35, sign: typeof o.shop === 'string' ? o.shop : undefined, awning: rng.chance(0.5) ? rng.pick(['#a8322a', '#2f5a48', '#b5862f']) : undefined, seed: rng.int(0, 1e6) }));
  b.at(0, foot - 0.08, 0, () => stringCourse(b, { plan, h: 0.12, out: 0.05, color: trim }));
  b.collideBox(w, H, d);

  const bayW = bayKind === 'wide' ? w - 0.5 : Math.min(w * 0.56, 2.9);
  const bayX = bayKind === 'narrow' ? -side * (w / 2 - bayW / 2 - 0.3) : 0;
  const bayFloors = Math.max(1, floors - 1 - (floors > 3 ? 1 : 0));
  s.within({ y: y1 }, () => {
    wallsOn(s, plan, { h: upper * (floors - 1), mat, color }, rng, (e, i) => {
      const list: Opening[] = [];
      for (let f = 0; f < floors - 1; f++) {
        const y = f * upper + 0.8;
        if (i !== 0) list.push(...back(e, i, y));
        else if (bayKind === 'none' || f >= bayFloors) list.push(...row(Math.max(2, Math.round(w / 1.75)), e.length, y, win));
        else if (bayKind === 'narrow') {
          const [from, to] = side > 0 ? [bayX + bayW / 2, w / 2] : [-w / 2, bayX - bayW / 2];
          list.push({ x: (from + to) / 2, y, window: { ...win, w: Math.min(0.9, to - from - 0.6) } });
        }
      }
      return list;
    });
    if (bayKind !== 'none') s.within({ x: bayX, z: -d / 2 }, () => bayOn(s, {
      w: bayW, h: upper, floors: bayFloors, depth: 0.75, shape: ends ? 'chamfer' : 'box', mat, color, trimColor: trim, boards: false,
      window: { ...win, trim: 'board', flowers: false }, front: Math.max(2, Math.round(bayW / 1.3)), brackets: 'corbel', roof: bayFloors < floors - 1 || topRoof === 'parapet' ? 'lead' : 'flat',
    }, rng));
    else {
      for (let f = 0; f < floors - 1; f++) if (rng.chance(0.55)) {
        balconyOn(s, { x: 0, y: f * upper + 0.05, z: -d / 2 }, { w: w * 0.55, depth: 0.8, railing: 'belly', consoles: 'iron', slab: 'stone' });
        b.at(0, f * upper + 0.05, -d / 2, () => clutterOn(b, w * 0.55, 0.8, rng));
      }
    }
    for (let f = 0; f < floors - 1; f++) b.at(0, f * upper - 0.05, 0, () => stringCourse(b, { plan, h: 0.2, out: 0.09, color: trim }));
    b.at(0, 0, -d / 2, () => {
      if (brick) quoins(b, { w, h: upper * (floors - 1), color: trim });
      else for (const q of [1, -1]) b.at(q * (w / 2 - 0.17), 0.1, 0, () => pilaster(b, { h: upper * (floors - 1) - 0.1, w: 0.3, out: 0.06, color: trim }));
      if (bayKind === 'none') b.at(0, upper * (floors - 1) - 0.42, 0, () => medallion(b, { r: 0.24, color: trim }));
      if (laundry) {
        const y = upper * Math.max(1, floors - 2) + 0.5, z = bayKind === 'none' ? -0.85 : -0.95;
        laundryLine(b, { from: [w / 2 - 0.3, y, z], to: [-w / 2 + 0.3, y, z], seed: rng.int(0, 1e6) });
      }
    });
  });
  s.within({ y: H }, () => {
    if (topRoof === 'parapet') {
      cornice(b, { plan, out: 0.42, h: 0.5, style: rng.pick(['dentil', 'modillion', 'plain'] as const), color: trim });
      b.at(0, 0.5, 0, () => flatRoof(b, { w, d, parapet: 0.65, mat, color: shade(color, 0.96) }));
    } else {
      b.at(0, -0.35, 0, () => cornice(b, { plan, out: 0.3, h: 0.35, style: brick ? 'saw' : 'plain', mat: brick ? 'brick' : undefined, color: brick ? color : trim }));
      tiledRoof(b, { w, d, eave: 0.4, verge: 0.04, kind: 'gable', ridge: 'x', h: 1.9, old: wear > 0.2, gableMat: mat, gableColor: color, soffit: trim });
    }
    b.at(-side * w * 0.3, topRoof === 'parapet' ? 0.5 : 1.1, d * 0.22, () => chimney(b, { h: 1.3, pots: 2 }));
    if (dish) b.at({ x: side * w * 0.32, y: topRoof === 'parapet' ? 1.15 : 0.6, z: -d / 2 + 0.3, ry: 2.6 }, () => satelliteDish(b));
  });
  b.at(-side * (w / 2 - 0.08), 0, -d / 2, () => downpipe(b, { h: H }));
}

/** Terrace of different row houses side by side, centred in x, `n` houses from left to right. */
export function rowHouses(b: ModelBuilderApi, o: { n: number; d?: number; seed?: number; wear?: number; shops?: number }): void {
  onSite(b, (s) => {
    const rng = dice(b, o.seed);
    const widths = Array.from({ length: o.n }, () => rng.range(4.4, 6.2));
    let x = widths.reduce((a, c) => a + c, 0) / 2;
    // Neighbours never share a colour.
    const colors = [...PAINTS.balat];
    let last = '';
    for (const w of widths) {
      const color = rng.pick(colors.filter((c) => c !== last));
      last = color;
      const house = { w, d: o.d, color, floors: rng.int(2, 4), wear: (o.wear ?? 0.3) * rng.range(0.4, 1.6), seed: rng.int(0, 1e6), shop: rng.chance(o.shops ?? 0) };
      s.within({ x: x - w / 2 }, () => rowHouseOn(s, house));
      x -= w;
    }
  });
}
