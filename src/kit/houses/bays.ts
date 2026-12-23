import type { ModelBuilderApi, Rng, Vec2 } from '@contracts';
import { wallOn, type Opening } from './facade.ts';
import { bracketRow, cornerBoards, cornice, stringCourse } from './ornament.ts';
import { dice, shade } from './palette.ts';
import { cornerDome } from './roofs.ts';
import { edges, growPlan, plate } from './shapes.ts';
import { onSite, type Site } from './site.ts';
import type { WindowOptions } from './windows.ts';

export interface BayOptions {
  w: number;
  /** Storey height and number of storeys. */
  h?: number;
  floors?: number;
  depth?: number;
  /** `box` square, `chamfer` with slanted sides, `round` a polygon that reads as a curve. */
  shape?: 'box' | 'chamfer' | 'round';
  mat?: string;
  color?: string;
  trimColor?: string;
  /** Windows on the front and on each side. */
  front?: number;
  side?: number;
  window?: WindowOptions;
  sill?: number;
  /** `corbel` stone steps with two consoles, `steps` without the consoles, for example above a shop sign. */
  brackets?: 'curved' | 'scroll' | 'straight' | 'corbel' | 'steps' | 'none';
  roof?: 'tile' | 'lead' | 'dome' | 'flat' | 'none';
  /** Corner boards and board bands of timber houses. */
  boards?: boolean;
  seed?: number;
}

/** Plan of a bay in front of a wall on z = 0, open at the back. */
export function bayPlan(w: number, depth: number, shape: BayOptions['shape'] = 'box'): Vec2[] {
  const r = w / 2;
  if (shape === 'box') return [[r, 0], [r, -depth], [-r, -depth], [-r, 0]];
  if (shape === 'chamfer') {
    const c = Math.min(depth, w * 0.28);
    return [[r, 0], [r - c, -depth], [-r + c, -depth], [-r, 0]];
  }
  return Array.from({ length: 6 }, (_, i): Vec2 => {
    const a = (i * Math.PI) / 5;
    return [r * Math.cos(a), -depth * Math.sin(a)];
  });
}

/** Closed bay window (cumba) of one or more storeys. Wall face on z = 0, floor of the bay at y = 0. */
export function bay(b: ModelBuilderApi, o: BayOptions): void {
  onSite(b, (s) => bayOn(s, o, dice(b, o.seed)));
}

/** `bay` on an open site: its windows are shared with the rest of the house. */
export function bayOn(s: Site, o: BayOptions, rng: Rng): void {
  const { b } = s;
  const [w, h, floors, depth] = [o.w, o.h ?? 3.1, o.floors ?? 1, o.depth ?? 0.8];
  const plan = bayPlan(w, depth, o.shape);
  const H = h * floors;
  const trim = o.trimColor ?? '#f3efe6';
  const mat = o.mat ?? 'wood-painted';
  const win: WindowOptions = o.window ?? { w: 0.85, h: 1.75, trim: 'board', trimColor: trim };
  const sill = o.sill ?? 0.75;
  const list = edges(plan, false);
  const front = list.reduce((m, e) => Math.max(m, e.length), 0);
  for (const e of list) {
    const isFront = o.shape === 'round' || e.length > front - 0.01;
    const n = Math.min(isFront ? (o.front ?? Math.max(1, Math.round(e.length / 1.35))) : (o.side ?? 1), Math.floor(e.length / 0.5));
    // Windows in narrow sides shrink with them.
    const width = Math.min(win.w, e.length / Math.max(1, n) - 0.3);
    const fits = n > 0 && width > 0.28;
    const openings: Opening[] = fits ? Array.from({ length: floors * n }, (_, i) => ({ x: e.length / 2 - (((i % n) + 0.5) * e.length) / n, y: Math.floor(i / n) * h + sill, window: { ...win, w: width, shutters: width < win.w || !isFront ? 'none' as const : win.shutters } })) : [];
    b.at({ x: e.x, z: e.z, ry: e.ry }, () => wallOn(s, { w: e.length, h: H, mat, color: o.color, openings, thickness: 0.16 }, rng));
  }
  const [r] = [w / 2];
  // Underside and, under a flat top, the lid.
  b.mat('white', shade(trim, 0.86)).polygon([...plan].map(([x, z]) => [x, 0, z] as const).reverse());
  if (b.lod < 2) {
    const ends: Vec2[] = plan.map(([x, z]) => [x, z]);
    stringCourse(b, { plan: ends, closed: false, h: 0.2, out: 0.05, mat: 'white', color: trim });
    for (let f = 1; f < floors; f++) b.at(0, f * h - 0.08, 0, () => stringCourse(b, { plan: ends, closed: false, h: 0.18, out: 0.05, mat: o.boards === false ? mat : 'white', color: o.boards === false ? o.color : trim }));
    if (o.boards !== false && (o.shape ?? 'box') === 'box') cornerBoards(b, { plan, h: H, color: trim, width: 0.13 });
  }
  const brackets = o.brackets ?? 'curved';
  if (brackets === 'corbel' || brackets === 'steps') {
    if (b.lod < 2) for (let i = 0; i < 3; i++) {
      const k = (3 - i) / 3;
      b.mat('limestone-pale', trim).extrude(plan.map(([x, z]): Vec2 => [x * (0.72 + 0.28 * k), z * k]), 0.22, { y: -0.22 * (i + 1), caps: 'bottom' });
    }
    if (b.detail && brackets === 'corbel') for (const x of [-r * 0.62, r * 0.62]) plate(b, [[0, -1.02], [0.08, -1], [0.16, -0.82], [depth * 0.62, -0.66], [0, -0.66]], 0.22, x);
  } else if (brackets !== 'none') bracketRow(b, { w: w - 0.1, n: Math.max(2, Math.round(w / 1.3) + 1), out: depth, kind: brackets, color: trim });
  const top = o.roof ?? 'none';
  if (top === 'none') return;
  b.at(0, H, 0, () => {
    if (top === 'dome') {
      const R = Math.min(r * 0.9, depth * 1.1);
      b.at(0, 0, -depth * 0.1, () => {
        b.at(0, 0, 0, () => cornice(b, { plan: growPlan(bayPlan(w, depth, o.shape), 0.01), closed: false, out: 0.25, h: 0.35, color: trim }));
        b.mat('lead').polygon(plan.map(([x, z]) => [x, 0.35, z] as const));
        b.at(0, 0.3, 0, () => cornerDome(b, { r: R, drum: 0.45 }));
      });
      return;
    }
    const e = top === 'tile' ? 0.28 : 0.14;
    const wide = growPlan([...plan, ...(o.shape === 'round' ? [] : [])], 0).map(([x, z]): Vec2 => [x * (1 + (e * 2) / w), z === 0 ? 0 : z - e * Math.min(1, -z / depth)]);
    b.mat('white', trim).extrude(wide, 0.14);
    if (top === 'flat') return;
    b.mat(top === 'tile' ? 'roof-tile' : 'lead');
    const rise = depth * 0.62;
    for (let i = 0; i < wide.length - 1; i++) {
      const [p, q] = [wide[i]!, wide[i + 1]!];
      const inner = (x: number): number => Math.max(-r * 0.62, Math.min(r * 0.62, x));
      b.polygon([[p[0], 0.14, p[1]], [q[0], 0.14, q[1]], [inner(q[0]), 0.14 + rise, 0], ...(Math.abs(inner(q[0]) - inner(p[0])) > 0.01 ? [[inner(p[0]), 0.14 + rise, 0] as const] : [])]);
    }
  });
}

export interface TowerOptions {
  r: number;
  h: number;
  floors?: number;
  sides?: number;
  mat?: string;
  color?: string;
  trimColor?: string;
  window?: WindowOptions;
  roof?: 'dome' | 'onion' | 'spire';
  roofMat?: string;
  /** Sides that disappear inside the building, by index from the front, running to the right. */
  hidden?: readonly number[];
  seed?: number;
}

/** Polygonal corner turret with windows all around and a dome, an onion or a spire. */
export function turret(b: ModelBuilderApi, o: TowerOptions): void {
  onSite(b, (s) => turretOn(s, o, dice(b, o.seed)));
}

/** `turret` on an open site: its windows are shared with the rest of the house. */
export function turretOn(s: Site, o: TowerOptions, rng: Rng): void {
  const { b } = s;
  const n = o.sides ?? 8, floors = o.floors ?? 2, h = o.h / floors;
  const trim = o.trimColor ?? '#f5f1e8';
  const plan = Array.from({ length: n }, (_, i): Vec2 => {
    const a = Math.PI / 2 - Math.PI / n + (i * Math.PI * 2) / n;
    return [o.r * Math.cos(a), -o.r * Math.sin(a)];
  });
  edges(plan).forEach((e, i) => {
    if (o.hidden?.includes(i)) return;
    const win: WindowOptions = o.window ?? { w: Math.min(0.8, e.length - 0.45), h: 1.7, trim: 'board', trimColor: trim };
    const openings: Opening[] = Array.from({ length: floors }, (_, f) => ({ x: 0, y: f * h + 0.85, window: win }));
    b.at({ x: e.x, z: e.z, ry: e.ry }, () => {
      wallOn(s, { w: e.length, h: o.h, mat: o.mat ?? 'wood-painted', color: o.color, openings, thickness: 0.16 }, rng);
      if (b.detail) {
        b.mat('white', trim);
        for (const q of [1, -1]) b.box(0.09, o.h, 0.03, { x: q * (e.length / 2 - 0.04), z: -0.015, skip: 'ktb' });
      }
    });
  });
  for (let f = 0; f < floors; f++) b.at(0, f === 0 ? 0 : f * h - 0.05, 0, () => stringCourse(b, { plan, h: f === 0 ? 0.3 : 0.2, out: 0.06, mat: 'white', color: trim }));
  b.at(0, o.h - 0.35, 0, () => cornice(b, { plan, out: 0.35, h: 0.35, style: 'plain', mat: 'white', color: trim }));
  b.at(0, o.h, 0, () => cornerDome(b, { r: o.r * 1.02, drum: 0.12, shape: o.roof ?? 'onion', rise: o.r * (o.roof === 'spire' ? 2.6 : 1.7), mat: o.roofMat ?? 'lead' }));
}
