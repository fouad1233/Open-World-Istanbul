import type { ModelBuilderApi, Vec2, Vec3 } from '@contracts';
import { hash2 } from '../../core/math/rng.ts';
import { polygonOutline } from '../ottoman/shapes.ts';
import { battlements, type BattlementOptions } from './curtain.ts';
import { crestPlants, ivy, jointPlants } from './greenery.ts';
import { drawWall, type WallOpening, type WallSpec } from './masonry.ts';
import { crestLoss, tornStretches, type Breach, type Decay } from './noise.ts';
import { PlanLine } from './plan-line.ts';
import { masonry, type MasonryKind } from './styles.ts';

/** Plan of a tower. */
export type TowerShape = 'square' | 'pentagon' | 'hexagon' | 'octagon' | 'round' | 'horseshoe';

/** A tower of a town wall. */
export interface WallTowerOptions extends Decay {
  shape?: TowerShape;
  /** Width along the wall. Default 11 m. */
  w?: number;
  /** Depth of a square tower. Default `w`. */
  d?: number;
  /** Height of the platform. Default 18 m. */
  h?: number;
  style?: MasonryKind;
  /** Windows of the upper chamber per side. Default 2 (1 on narrow sides). */
  windows?: number;
  /** A row of arrow slits below. Default true. */
  slits?: boolean;
  battlements?: BattlementOptions | false;
  worn?: number;
  batter?: number;
  ivy?: number;
  /** Doorway towards the town (+Z). Default true. */
  door?: boolean;
  /** The tower reaches this far below y = 0, for sloping ground. Default 1 m. */
  footing?: number;
  /** A crack from top to bottom, as an angle seen from the middle: 0 = front. */
  split?: number;
}

/** Corners of a tower in plan, counter-clockwise from above. */
export function towerOutline(shape: TowerShape, w: number, d = w): Vec2[] {
  if (shape === 'square') return [[w / 2, d / 2], [w / 2, -d / 2], [-w / 2, -d / 2], [-w / 2, d / 2]];
  if (shape === 'pentagon') return [[w / 2, d / 2], [w / 2, -d * 0.2], [0, -d * 0.62], [-w / 2, -d * 0.2], [-w / 2, d / 2]];
  if (shape === 'horseshoe') return [[w / 2, d / 2], ...Array.from({ length: 11 }, (_, i): Vec2 => [(w / 2) * Math.cos((Math.PI * i) / 10), -(w / 2) * Math.sin((Math.PI * i) / 10) - d / 2 + w / 2]), [-w / 2, d / 2]];
  return polygonOutline(shape === 'hexagon' ? 6 : shape === 'octagon' ? 8 : 24, w / 2);
}

/** Tower of the land or sea walls: brick-banded shaft, windows of the upper chamber, arrow slits, platform with battlements, decay and cracks. Front to -Z. */
export function wallTower(b: ModelBuilderApi, o: WallTowerOptions = {}): void {
  const shape = o.shape ?? 'square', w = o.w ?? 11, d = o.d ?? w, h = o.h ?? 18, style = masonry(o.style ?? 'theodosian'), { decay = 0, batter = 0.008, seed = Math.round(w * 7 + h * 3) } = o;
  const path = towerOutline(shape, w, d).map(([x, z]): Vec3 => [x, 0, z]), line = new PlanLine(path, true), round = shape === 'round' || shape === 'horseshoe';
  const wall = Math.min(2.2, w * 0.2), breaches: Breach[] = [...(o.breaches ?? [])];
  if (o.split !== undefined) {
    const s = nearest(line, -Math.sin(o.split) * 100, -Math.cos(o.split) * 100);
    breaches.push({ s, w: w * 0.42, depth: 0.88 });
  }
  const loss = (s: number): number => crestLoss(s, h, { decay, breaches, seed }), top = (s: number): number => h - loss(s);
  const openings: WallOpening[] = [];
  const sides = round ? 1 : line.corners.length - 1;
  for (let i = 0; i < sides; i++) {
    const [a, e] = round ? [0, line.length] : [line.corners[i]!, line.corners[i + 1]!], back = !round && line.at((a + e) / 2).nz > 0.7, n = round ? Math.round(line.length / 5) : o.windows ?? (e - a > 7 ? 2 : 1);
    if ((e - a) < 3) continue;
    if (h > 9) for (const s of line.spread((e - a) / n, a, e)) openings.push({ s, y: h - 5.2, w: Math.min(1.5, ((e - a) / n) * 0.36), h: 2.3, depth: 1 });
    if (o.slits !== false && !back && h > 7) for (const s of line.spread(Math.max(3.5, (e - a) / 2), a, e)) openings.push({ s, y: h * 0.42, w: 0.28, h: 1.3, shape: 'rect', depth: 0.6 });
    if (back && o.door !== false) openings.push({ s: (a + e) / 2, y: 0.05, w: 1.9, h: 3, depth: 1.6 });
  }
  // What stands in a breach would hang in the air.
  const whole = openings.filter((p) => top(p.s) > p.y + p.h + 0.7 && top(p.s - p.w) > p.y + p.h + 0.5 && top(p.s + p.w) > p.y + p.h + 0.5);
  const spec: WallSpec = { line, top, style, thickness: wall, batter, footing: o.footing ?? 1, openings: whole, worn: o.worn ?? decay * 0.7 + 0.08, seed, cell: round ? 1.3 : 1.15, fine: tornStretches(breaches) };
  b.at(0, 0, 0, () => {
    drawWall(b, { ...spec, hollow: b.lod > 0 || (decay === 0 && breaches.length === 0) });
    // Platform; in a ruin the vault below has come down a little.
    const floor = breaches.length || decay > 0.5 ? h * 0.45 : h - 0.9 - decay * 1.5, inner = line.offset(-wall * 0.9);
    b.mat('rubble-wall', decay > 0.2 ? '#8c8a66' : '#a89c86').uvScale(0.6).polygon(inner.map(([x, , z]): Vec3 => [x, floor, z]));
    if (o.battlements !== false) battlements(b, { ...o.battlements, line, style, y: () => h - 0.1, present: (s) => loss(s) < 0.3 && hash2(Math.round(s * 7), 9, seed) > decay * 0.9, out: () => -batter * h, pitch: o.battlements?.pitch ?? (round ? 1.9 : 2.1) });
    if (decay > 0) {
      const height = (s: number): number => top(s);
      jointPlants(b, { path, closed: true, h: height, perMetre: decay * 0.6, batter });
      crestPlants(b, { path, closed: true, y: top, out: -wall / 2, spread: wall * 0.7, step: 1 / decay, bushes: 0.25 });
      if (b.detail) for (let i = 0; i < 4; i++) b.at(b.random(-0.25, 0.25) * w, floor, b.random(-0.25, 0.25) * d, () => crestPlants(b, { path: [[-1.5, 0, 0], [1.5, 0, 0]], y: () => 0, out: 0, spread: 2, step: 1, bushes: 0.4 }));
    }
    if (o.ivy) ivy(b, { path, closed: true, h: (s) => top(s), amount: o.ivy, batter, seed });
    const low = -(o.footing ?? 1);
    if (shape === 'square') b.collideBox(w, floor - low, d, { y: low });
    else b.collideCylinder(w / 2, floor - low, { y: low });
  });
}

/** Way along a closed line to the place that looks towards (x, z). */
function nearest(line: PlanLine, x: number, z: number): number {
  let best = 0, far = -Infinity;
  for (let s = 0; s < line.length; s += 0.5) {
    const p = line.at(s), dot = p.nx * x + p.nz * z - Math.abs(p.x * z - p.z * x) * 0.02;
    if (dot > far) [best, far] = [s, dot];
  }
  return best;
}

/** One storey of a great castle tower. */
export interface KeepStage { r: number; h: number }

/** A great round tower of the Bosphorus castles. */
export interface GreatTowerOptions {
  /** Radius at the foot. Default 11.9 m, the tower of Sarıca Paşa. */
  r?: number;
  /** Height of the lower drum. Default 21 m. */
  h?: number;
  /** Drums that step back above it. Default one, 7 m high. */
  stages?: readonly KeepStage[];
  /** 12 for the tower of Halil Paşa; round when left out. */
  sides?: number;
  style?: MasonryKind;
  /** Conical lead roof, as before the 18th century. */
  roof?: boolean;
  decay?: number;
  batter?: number;
  footing?: number;
  /** Windows around each storey. Default 5. */
  windows?: number;
  ivy?: number;
  seed?: number;
}

/** Great round or many-sided tower of Rumeli Hisarı and Anadolu Hisarı: massive drum, wall walk with battlements, narrower drums stepping back above. */
export function greatTower(b: ModelBuilderApi, o: GreatTowerOptions = {}): void {
  const { r = 11.9, h = 21, decay = 0, batter = 0.02, windows = 5, seed = Math.round(r * 10) } = o, style = o.style ?? 'ottoman', look = masonry(style), stages: KeepStage[] = [{ r, h }, ...(o.stages ?? [{ r: r * 0.62, h: 7 }])], sides = o.sides ?? (b.lod === 2 ? 14 : 36);
  let y = 0;
  stages.forEach((stage, i) => {
    const path = polygonOutline(sides, stage.r).map(([x, z]): Vec3 => [x, 0, z]), line = new PlanLine(path, true), last = i === stages.length - 1, lean = i ? 0.004 : batter;
    const top = (s: number): number => stage.h - crestLoss(s, stage.h, { decay: decay * 0.5, seed: seed + i }), openings: WallOpening[] = [];
    for (let level = 0; level < Math.max(1, Math.floor(stage.h / 7)); level++) for (let k = 0; k < windows; k++) {
      const s = ((k + 0.5 + level * 0.37) / windows) * line.length;
      openings.push({ s: s % (line.length - 1.5) + 0.75, y: i ? stage.h * 0.35 : 5 + level * 6.5, w: i ? 0.9 : level ? 1 : 0.32, h: i || level ? 1.7 : 1.4, shape: i || level ? 'round' : 'rect', depth: 1.4, ring: i || level ? 0.35 : 0 });
    }
    if (i) openings.push({ s: line.length * 0.5 + stage.r * 0.6, y: 0, w: 1.5, h: 2.4, depth: 1.2 });
    b.at(0, y, 0, () => {
      drawWall(b, { line, top, style: look, thickness: 2, batter: lean, footing: i ? 0.3 : o.footing ?? 1.5, openings: openings.filter((p, k) => !openings.some((q, m) => m < k && Math.abs(q.s - p.s) < 1.6 && Math.abs(q.y - p.y) < 3)), worn: 0.12 + decay * 0.5, seed: seed + i, cell: stage.r > 8 ? 1.7 : 1.3, hollow: true });
      const R = stage.r - lean * stage.h;
      b.mat('rubble-wall', '#aaa08a').uvScale(0.6).cylinder(R - 1.2, 0.4, { y: stage.h - 0.8, segments: 28 });
      if (!(last && o.roof)) battlements(b, { line, style: look, y: () => stage.h - 0.1, pitch: 2.1, w: 1.25, h: 1.1, parapet: 0.75, thickness: 0.75, cap: 'pitched', out: () => -lean * stage.h, present: (s) => hash2(Math.round(s * 9), i, seed) > decay * 0.6 });
      b.collideCylinder(stage.r - (lean * stage.h) / 2, stage.h + (i ? 0 : o.footing ?? 1.5) - 0.4, { y: i ? 0 : -(o.footing ?? 1.5) });
      if (o.ivy && i === 0) ivy(b, { path, closed: true, h: stage.h * 0.8, amount: o.ivy, batter: lean, seed });
      if (decay) jointPlants(b, { path, closed: true, h: stage.h, perMetre: decay * 0.5, batter: lean });
      if (last && o.roof) b.at(0, stage.h - 0.6, 0, () => {
        b.mat('lead').lathe([[R + 0.7, 0], [R + 0.7, 0.2], [R * 0.45, R * 0.95], [0, R * 2.1]], { segments: 32 });
        b.mat('gold').at(0, R * 2.1 - 0.2, 0, () => void b.lathe([[0.1, 0], [0.32, 0.5], [0.08, 0.9], [0.2, 1.3], [0, 2]], { segments: 10 }));
      });
    });
    y += stage.h - 0.3;
  });
}
