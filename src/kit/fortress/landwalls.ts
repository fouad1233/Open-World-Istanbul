import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { hash2 } from '../../core/math/rng.ts';
import { curtainWall } from './curtain.ts';
import type { Breach } from './noise.ts';
import { PlanLine } from './plan-line.ts';
import { wallTower, type TowerShape } from './towers.ts';
import type { MasonryKind } from './styles.ts';

type Ground = (x: number, z: number) => number;

/** A stretch of wall with towers. */
export interface TowerWallOptions {
  /** Foot of the wall on the ground, town on the left of the way. */
  path: readonly Vec3[];
  /** Ground height next to the path, for the towers. Default: the height of the path. */
  ground?: Ground;
  h?: number;
  thickness?: number;
  style?: MasonryKind;
  /** Average state, 0 = restored, 1 = ruin; every stretch and tower varies around it. */
  decay?: number;
  ivy?: number;
  /** Tower to tower. */
  spacing?: number;
  /** Where the first tower stands. Default half a spacing. */
  first?: number;
  /** Shapes in turn. */
  towers?: readonly TowerShape[];
  towerW?: number;
  towerH?: number;
  /** Share of stretches with a breach, 0..1. Default follows `decay`. */
  breaches?: number;
  seed?: number;
}

/** Draws a wall and its towers; `out` = how far the middle of a tower stands in front of the face. */
function towerWall(b: ModelBuilderApi, o: Required<Omit<TowerWallOptions, 'ground' | 'first' | 'ivy' | 'breaches'>> & Pick<TowerWallOptions, 'ground' | 'first' | 'ivy' | 'breaches'>, out: number): void {
  const line = new PlanLine(o.path), { decay, seed, spacing } = o, chance = o.breaches ?? decay * 0.7, breaches: Breach[] = [];
  const spots: number[] = [];
  for (let s = o.first ?? spacing / 2; s < line.length + 0.01; s += spacing) spots.push(s);
  const edges = [0, ...spots, line.length];
  for (let i = 0; i + 1 < edges.length; i++) {
    const l = edges[i + 1]! - edges[i]!;
    if (l > o.towerW * 2 && hash2(i, 1, seed) < chance) breaches.push({ s: edges[i]! + l * (0.35 + 0.3 * hash2(i, 2, seed)), w: l * (0.18 + 0.25 * hash2(i, 3, seed)), depth: 0.45 + 0.5 * hash2(i, 4, seed) });
  }
  curtainWall(b, { path: o.path, h: o.h, thickness: o.thickness, style: o.style, decay, breaches, ivy: o.ivy, seed });
  spots.forEach((s, i) => {
    const p = line.frame(s, 0, out), y = o.ground ? o.ground(p.x, p.z) : line.at(s).y, own = Math.min(1, Math.max(0, decay * (0.4 + 1.3 * hash2(i, 5, seed))));
    b.at({ ...p, y }, () => wallTower(b, {
      shape: o.towers[i % o.towers.length], w: o.towerW * (0.94 + 0.12 * hash2(i, 6, seed)), h: o.towerH * (0.95 + 0.1 * hash2(i, 7, seed)), style: o.style, decay: own, ivy: o.ivy ? o.ivy * 1.2 * hash2(i, 8, seed) : 0,
      split: own > 0.55 && hash2(i, 9, seed) > 0.4 ? hash2(i, 10, seed) * 1.6 - 0.8 : undefined, footing: 2, seed: seed * 31 + i,
    }));
  });
}

/** Main wall of Theodosius II: 12 m high, 5 m thick, towers of 18 to 20 m every 55 m, mostly square, some octagonal. */
export function innerWall(b: ModelBuilderApi, o: TowerWallOptions): void {
  towerWall(b, { h: 11.5, thickness: 4.8, style: 'theodosian', decay: 0.35, spacing: 55, towers: ['square', 'square', 'octagon', 'square', 'hexagon'], towerW: 11, towerH: 18.5, seed: 1, ivy: 0.25, ...o }, 4.4);
}

/** Outer wall: 8 m high, 2 m thick, small square and horseshoe towers halfway between those of the inner wall. */
export function outerWall(b: ModelBuilderApi, o: TowerWallOptions): void {
  towerWall(b, { h: 7, thickness: 2, style: 'theodosian', decay: 0.5, spacing: 55, first: o.first ?? 1e-3, towers: ['horseshoe', 'square'], towerW: 6, towerH: 11, seed: 2, ivy: 0.4, ...o }, 2);
}

/** Sea wall of Marmara or the Golden Horn: patched masonry with spolia, square towers every 60 m. */
export function seaWall(b: ModelBuilderApi, o: TowerWallOptions): void {
  towerWall(b, { h: 9.5, thickness: 2.8, style: 'sea', decay: 0.5, spacing: 60, towers: ['square', 'square', 'pentagon'], towerW: 9, towerH: 13.5, seed: 3, ivy: 0.35, ...o }, 3);
}

/** Wall of the Genoese colony: grey stone without brick, plain battlements, round and square towers. */
export function genoeseWall(b: ModelBuilderApi, o: TowerWallOptions): void {
  towerWall(b, { h: 8.5, thickness: 2, style: 'genoese', decay: 0.3, spacing: 45, towers: ['horseshoe', 'square'], towerW: 7.5, towerH: 14, seed: 4, ivy: 0.3, ...o }, 2);
}

/** Moat in front of the land walls. */
export interface MoatOptions {
  /** Edge on the town side; the ditch lies on the right of the way. */
  path: readonly Vec3[];
  w?: number;
  /** Depth of the bed under the ground; the caller lowers the terrain. 0 = filled up, as most of it is today. */
  depth?: number;
  /** Height of the breastwork on the town side. Default 1.6 m. */
  parapet?: number;
  /** Vegetable beds of the Yedikule gardens in the bed. Default true. */
  gardens?: boolean;
  decay?: number;
}

/** Moat with its breastwork, retaining walls, cross walls and the vegetable gardens in its bed. */
export function moat(b: ModelBuilderApi, o: MoatOptions): void {
  const { path, w = 18, depth = 0, parapet = 1.6, decay = 0.5 } = o, line = new PlanLine(path);
  const low = path.map(([x, y, z]): Vec3 => [x, y - depth, z]);
  curtainWall(b, { path: low, h: depth + parapet, thickness: 0.9, decay, battlements: decay < 0.25 ? { pitch: 1.9, h: 0.6, parapet: 0.3, thickness: 0.5 } : false, stairs: false, style: 'theodosian', ivy: 0.2, seed: 5 });
  if (depth > 0.3) curtainWall(b, { path: new PlanLine(low).offset(w).reverse(), h: depth + 0.3, thickness: 0.9, decay: decay * 0.6, battlements: false, stairs: false, seed: 6 });
  // Cross walls that once held the water in level basins.
  for (const s of line.spread(60)) {
    const [p, q] = [line.point(s, line.at(s).y - depth, w), line.point(s, line.at(s).y - depth, 0)];
    curtainWall(b, { path: [p, q], h: Math.max(0.8, depth * 0.9), thickness: 1.2, decay: 0.6, battlements: false, stairs: false, seed: 7 });
  }
  if (o.gardens === false || b.lod === 2) return;
  for (const s of line.spread(9)) {
    if (hash2(Math.round(s), 3, 9) < 0.18) continue;
    const p = line.frame(s, line.at(s).y - depth, w / 2);
    b.at(p, () => vegetableBeds(b, { w: 7.6, d: w - 4, crop: Math.floor(hash2(Math.round(s), 4, 9) * 4) }));
  }
}

const CROPS: ReadonlyArray<readonly [color: string, h: number, r: number]> = [['#7fae4a', 0.24, 0.17], ['#5d8a3c', 0.34, 0.2], ['#a2443f', 0.24, 0.16], ['#8fb85a', 0.42, 0.14]];

/** Raised vegetable beds: lettuce, chard, red cabbage or leek in rows. Middle at the origin. */
export function vegetableBeds(b: ModelBuilderApi, o: { w?: number; d?: number; crop?: number } = {}): void {
  const { w = 8, d = 12, crop = 0 } = o, [color, h, r] = CROPS[crop % CROPS.length]!, beds = Math.max(1, Math.round(w / 1.5)), pitch = w / beds;
  for (let i = 0; i < beds; i++) {
    const x = (i - (beds - 1) / 2) * pitch;
    b.mat('dirt', '#6f5a42').box(pitch * 0.78, 0.22, d, { x, y: -0.02, skip: 'b', taper: [0.8, 0.98] });
    if (b.lod === 1) b.mat('hedge', color).box(pitch * 0.55, h * 0.7, d * 0.96, { x, y: 0.18, skip: 'b', taper: [0.7, 1] });
  }
  if (!b.detail) return;
  const places: Array<{ x: number; y: number; z: number; ry: number; s: number }> = [];
  for (let i = 0; i < beds; i++) for (const side of [-1, 1]) for (let z = -d / 2 + 0.4; z < d / 2 - 0.2; z += 0.55) places.push({ x: (i - (beds - 1) / 2) * pitch + side * pitch * 0.18, y: 0.18, z: z + side * 0.12, ry: b.random(0, 6), s: b.random(0.8, 1.2) });
  b.instances(places, (c) => {
    c.mat('hedge', color).uvScale(2);
    const outline: Vec2[] = [[r * 0.4, 0], [r * 1.15, h * 0.6], [r * 0.5, h], [0, h * 0.85]];
    c.lathe(outline, { segments: 6, flat: true });
  });
}

/** The whole system of the Theodosian walls. */
export interface LandWallsOptions {
  /** Outer face of the inner wall on the ground, town on the left of the way: from the Marmara northwards the path runs so that the country lies to its right. */
  path: readonly Vec3[];
  /** Ground height in the frame of the model. Default: level at the height of the path. */
  ground?: Ground;
  decay?: number;
  ivy?: number;
  /** Leaves parts out: roads run where the moat was. */
  outer?: boolean;
  moat?: boolean | Partial<MoatOptions>;
  seed?: number;
}

/** Theodosian land walls complete: inner wall with great towers, terrace, outer wall with small towers, moat with gardens. About 55 m deep. */
export function landWalls(b: ModelBuilderApi, o: LandWallsOptions): void {
  const { path, ground, decay = 0.4, ivy = 0.3, seed = 1 } = o, line = new PlanLine(path);
  innerWall(b, { path, ground, decay, ivy, seed });
  if (o.outer !== false) outerWall(b, { path: line.offset(19, ground), ground, decay: Math.min(1, decay * 1.3), ivy, seed: seed + 1 });
  if (o.moat !== false) moat(b, { path: line.offset(36, ground), decay: Math.min(1, decay * 1.5), ...(typeof o.moat === 'object' ? o.moat : {}) });
}
