import type { ModelBuilderApi } from '@contracts';
import { row, wallsOn, type Opening } from './facade.ts';
import { door } from './doors.ts';
import { cornice, plateBands } from './ornament.ts';
import { dice, shade } from './palette.ts';
import { chimney, roofTerrace } from './rooftop.ts';
import { flatRoof, tiledRoof } from './roofs.ts';
import { rectPlan } from './shapes.ts';
import { shopfront } from './shopfront.ts';
import { onSite, type Site } from './site.ts';
import type { HouseOptions } from './timber.ts';
import type { WindowOptions } from './windows.ts';

export interface GalataOptions extends HouseOptions {
  /** `banded` stone with brick courses, `stone` ashlar, `brick`. */
  masonry?: 'banded' | 'stone' | 'brick';
  /** Share of closed iron shutters. */
  closed?: number;
  shop?: boolean | string;
  roof?: 'tile' | 'terrace';
}

/** Old stone house or small han of Galata: thick banded walls, iron shutters, arched iron door, saw-tooth eaves. */
export function galataHouse(b: ModelBuilderApi, o: GalataOptions = {}): void {
  onSite(b, (s) => galataOn(s, o));
}

function galataOn(s: Site, o: GalataOptions): void {
  const { b } = s;
  const rng = dice(b, o.seed);
  const [w, d, floors] = [o.w ?? 8, o.d ?? 11, o.floors ?? 4];
  const masonry = o.masonry ?? rng.pick(['banded', 'banded', 'stone', 'brick'] as const);
  const mat = masonry === 'brick' ? 'brick-old' : 'ashlar-rough';
  const color = o.color ?? (masonry === 'brick' ? '#94604a' : rng.pick(['#b3a68b', '#a89a82', '#bcae96']));
  const stone = o.trim ?? '#c9bda4', rust = o.joinery ?? rng.pick(['#4b3f38', '#5d4336', '#3d4540', '#6e4a38']);
  const closed = o.closed ?? 0.3;
  const terrace = (o.roof ?? (rng.chance(0.5) ? 'terrace' : 'tile')) === 'terrace';
  const ground = 4.2, h = 3.4, H = ground + h * (floors - 1), front = -d / 2;
  const plan = rectPlan(w, d);
  const side = rng.chance(0.5) ? 1 : -1;
  const n = Math.max(2, Math.round(w / 2.1));
  const base: WindowOptions = { w: 0.95, h: 1.75, shape: 'segmental', bars: 'casement', trim: 'keystone', trimMat: 'limestone', trimColor: stone, frame: '#6b5a48', reveal: 0.24, shutterColor: rust };
  const pick = (): WindowOptions => (rng.chance(closed) ? { ...base, shutters: 'iron-closed' } : { ...base, shutters: rng.chance(0.75) ? 'iron' : 'none', grille: rng.chance(0.25) ? 'bars' : 'none' });

  const dx = side * (w / 2 - 1.6);
  const restW = w - 3.3, restX = -side * (w / 2 - restW / 2 - 0.25);
  wallsOn(s, plan, { h: ground, mat, color: shade(color, 0.92), thickness: 0.6 }, rng, (e, i) => {
    if (i !== 0) return i === 2 ? row(2, e.length, 1.3, { ...base, grille: 'bars' }) : [];
    const list: Opening[] = [{ x: dx, y: 0.17, door: { w: 1.7, h: 3, shape: 'round', style: 'iron', color: rust, trim: 'stone', trimColor: stone, steps: 1, lamp: o.lamp ?? true, anchor: o.anchor } }];
    if (o.shop) list.push({ x: restX, y: 0.02, hole: { w: restW, h: 3.3 } });
    else list.push(...row(Math.max(1, Math.round(restW / 2)), restW, 1.2, { ...base, grille: 'bars', h: 1.9 }).map((q) => ({ ...q, x: q.x + restX })));
    return list;
  });
  if (o.shop) b.at(restX, 0, front, () => shopfront(b, { w: restW, h: 3.3, sign: typeof o.shop === 'string' ? o.shop : undefined, seed: rng.int(0, 1e6), color: '#33302c' }));
  s.within({ y: ground }, () => {
    wallsOn(s, plan, { h: h * (floors - 1), mat, color, thickness: 0.5 }, rng, (e, i) => {
      if (i % 2) return [];
      return Array.from({ length: floors - 1 }, (_, f) => Array.from({ length: n }, (_, k): Opening => ({ x: e.length / 2 - ((k + 0.5) * e.length) / n, y: f * h + 0.85, window: pick() }))).flat();
    });
  });
  b.collideBox(w, H, d);
  if (masonry === 'banded') plateBands(b, { plan, from: 0.9, to: H - 0.6, step: 0.82, keep: [...Array.from({ length: floors - 1 }, (_, f) => ({ y0: ground + f * h + 0.68, y1: ground + f * h + 3 })), { y0: 0, y1: 3.9 }], w, n });
  // Iron tie anchors at floor level.
  if (b.detail) for (let f = 0; f < floors - 1; f++) for (const x of [w / 2 - 0.5, 0, -w / 2 + 0.5]) b.mat('rust', '#3b342f').box(0.05, 0.6, 0.05, { x, y: ground + f * h - 0.3, z: front - 0.03 }).box(0.26, 0.05, 0.05, { x, y: ground + f * h - 0.03, z: front - 0.03 });
  s.within({ y: H - 0.45 }, () => cornice(b, { plan, style: 'saw', out: 0.32, h: 0.45, mat: 'brick-old', color: '#a06a50' }));
  s.within({ y: H }, () => {
    if (terrace) {
      flatRoof(b, { w, d, parapet: 0.35, mat, color });
      b.at(0, 0.05, -0.5, () => roofTerrace(b, { w: w - 0.6, d: d - 1.8, parasol: rng.pick(['#e8dcc0', '#a8322a', '#2f5a48']), seed: rng.int(0, 1e6) }));
    } else tiledRoof(b, { w, d, eave: 0.35, h: 2, old: true, soffit: '#a08d74' });
    b.at(w * 0.3, terrace ? 0 : 0.8, d * 0.38, () => chimney(b, { h: 1.5, pots: 2 }));
  });
}

/** Arched gate of a han or courtyard, with iron leaves standing open. Passage along z. */
export function archedGate(b: ModelBuilderApi, o: { w?: number; h?: number; depth?: number; mat?: string; color?: string; name?: string; open?: number; shape?: 'round' | 'pointed' | 'segmental' } = {}): void {
  const [w, h, depth] = [o.w ?? 3, o.h ?? 4.2, o.depth ?? 1.4];
  const [pier, top] = [1.1, 1.3];
  const W = w + pier * 2;
  for (const s of [1, -1]) b.collideBox(pier, h + top, depth, { x: s * (w / 2 + pier / 2) });
  b.mat(o.mat ?? 'ashlar-rough', o.color).arch(w, h, depth, { shape: o.shape ?? 'round', pier, top });
  if (b.lod === 2) return;
  b.at(0, h + top - 0.05, 0, () => cornice(b, { plan: rectPlan(W, depth), style: 'saw', out: 0.25, h: 0.4, mat: 'brick-old' }));
  b.mat('lead').at(0, h + top + 0.33, 0, () => b.roof('gable', W, depth, 0.35, { overhang: 0.28, thickness: 0.06 }));
  if (o.name) b.sign(o.name, w * 0.9, 0.5, { y: h + 0.42, z: -depth / 2 - 0.09, background: '#d8d0bd', color: '#3b2b1c', font: 'serif', glow: 0.15 });
  if (!b.detail) return;
  if (o.name) b.mat('marble').box(w * 0.9 + 0.2, 0.7, 0.08, { y: h + 0.32, z: -depth / 2 - 0.03 });
  b.mat('limestone-pale');
  for (const s of [1, -1]) b.box(pier + 0.12, 0.22, depth + 0.14, { x: s * (w / 2 + pier / 2), y: h - w / 2 - 0.1 }).box(pier + 0.1, 0.6, depth + 0.1, { x: s * (w / 2 + pier / 2), bevel: 0.04 });
  const swing = o.open ?? 1.25;
  for (const s of [1, -1]) b.at({ x: (s * w) / 2, z: depth / 2 - 0.3, ry: -s * swing }, () => b.at(-s * (w / 4), 0, -0.2, () => door(b, { w: w / 2 - 0.04, h: h - w / 2 + 0.2, style: 'iron', color: '#4b3f38', trim: 'none' })));
}
