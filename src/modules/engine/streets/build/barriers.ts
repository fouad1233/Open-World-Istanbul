/** Walls, fences, hedges, guard rails and the city walls. */
import { hash2 } from '@core/math/index.ts';
import { BARRIER_KINDS, groundIndex } from '@kit/world/index.ts';
import type { Boxes } from './boxes.ts';
import { hexRgb, type MeshWriter, type Skin, skin, type SolidWriter } from './buffers.ts';
import type { Plan } from './plan.ts';
import { groundPath, type Path, pointAt, type Profile, screen, sweep } from './sweep.ts';
import { SCREEN } from './screen-kinds.ts';

const DOWN = -0.5;
const COPING = skin('concrete', '#b3aea3'), POST = skin('metal-painted', '#4b5055'), STEEL = skin('steel', '#a9aeb1'), DARK = skin('metal-painted', '#2c3230');
/** Garden and yard walls of the city: mostly rendered, often patched, some of rubble or brick. */
const WALLS: readonly Skin[] = [skin('plaster-worn', '#c9bca2'), skin('plaster-worn', '#b8b2a6'), skin('concrete', '#a7a298'), skin('rubble-wall', '#98907f'), skin('brick', '#9c5a45'), skin('plaster-worn', '#d6cdb9')];
const ROUGH = skin('rubble-wall', '#958b7a'), ASHLAR = skin('ashlar-rough', '#a39c8d'), HEDGE = skin('hedge');
const LAND_WALL = skin('brick-byzantine', '#b7a68c'), LAND_TOP = skin('ashlar-rough', '#9d927d'), LAND_CORE = skin('rubble-wall', '#94866f');

/**
 * The old walls differ by area (metres in the world frame): the one round the palace is plain and well kept, what is left of the Genoese one
 * is low and rough. Everywhere else they are Byzantine: stone with bands of brick, whole stretches robbed down to the core.
 */
const OLD_WALLS = [
  { name: 'palace', x0: 168, z0: 555, x1: 714, z1: 1389, face: skin('rubble-wall', '#aa9d88'), kept: 1, tallest: 13 },
  { name: 'genoese', x0: -756, z0: -1222, x1: 504, z1: 111, face: skin('rubble-wall', '#a29684'), kept: 0.6, tallest: 5.5 },
] as const;
const BYZANTINE = { face: LAND_WALL, kept: 0.7, tallest: Infinity };

/** Upright box section: up the right side, over the top, down the left side. */
const block = (half: number, low: number, high: number): Profile => [[half, low], [half, high], [-half, high], [-half, low]];

export function buildBarriers(plan: Plan, solid: SolidWriter, screens: MeshWriter, boxes: Boxes): void {
  const b = plan.tile.barriers;
  for (let i = 0; i < b.count; i++) {
    const points = b.xz.subarray(b.start[i] * 2, b.start[i + 1] * 2), kind = BARRIER_KINDS[b.kind[i]], h = b.height[i];
    if (points.length < 4) continue;
    const rigid = kind === 'city-wall' || kind === 'wall' || kind === 'retaining', path = groundPath(points, plan.relief, rigid ? 0.12 : 0.05);
    if (path.length < 0.5) continue;
    const dice = hash2(Math.floor((plan.tile.x + points[0]) / 40), Math.floor((plan.tile.z + points[1]) / 40), 90 + b.kind[i]);
    switch (kind) {
      case 'city-wall': cityWall(path, Math.max(2.5, h), plan, solid, boxes); break;
      case 'retaining':
        sweep(solid, path, block(0.28, DOWN, h), dice < 0.6 ? ROUGH : ASHLAR);
        coping(solid, path, 0.33, h, 0.12);
        boxes.along(path, 0, 0.3, DOWN, h + 0.1);
        break;
      case 'hedge': hedge(path, h, plan, solid, boxes); break;
      case 'guard-rail': guardRail(path, h, solid, boxes); break;
      case 'fence': fence(path, h, wireHere(plan, points) ? dice : 0.45 + dice * 0.55, solid, screens, boxes); break;
      case 'railing':
        screen(screens, path, 0, 0.08, h - 0.04, SCREEN.bars, hexRgb('#3a4044'));
        sweep(solid, path, block(0.03, h - 0.04, h + 0.02), DARK, false);
        boxes.along(path, 0, 0.05, DOWN, h);
        break;
      default: {
        const half = h < 1 ? 0.18 : 0.12;
        sweep(solid, path, block(half, DOWN, h), WALLS[Math.floor(dice * WALLS.length)]);
        coping(solid, path, half + 0.05, h, 0.07);
        boxes.along(path, 0, half, DOWN, h + 0.05);
      }
    }
  }
}

function coping(solid: SolidWriter, path: Path, half: number, at: number, thick: number): void {
  sweep(solid, path, [[half - 0.05, at], [half, at], [half, at + thick * 0.7], [0, at + thick], [-half, at + thick * 0.7], [-half, at], [-half + 0.05, at]], COPING);
}

/** Posts every `step` metres and at both ends. */
function posts(path: Path, step: number, width: number, h: number, solid: SolidWriter, s: Skin): void {
  const n = Math.max(1, Math.round(path.length / step));
  for (let k = 0; k <= n; k++) {
    const p = pointAt(path, (path.length * k) / n);
    solid.box(p.x, p.y - 0.2, p.z, width, h + 0.2, width, p.yaw, s);
  }
}

/** Grounds that people fence in with wire: pitches, yards of works, tracks, open land. Everywhere else a fence has bars. */
const WIRE = new Set((['pitch-grass', 'pitch-hard', 'industrial', 'rail', 'parking', 'dirt', 'track', 'farmland', 'scrub', 'runway', 'apron', 'playground'] as const).map((id) => groundIndex(id)));

function wireHere(plan: Plan, points: Float32Array): boolean {
  const k = Math.floor(points.length / 4) * 2, i = Math.min(k, points.length - 4);
  const dx = points[i + 2] - points[i], dz = points[i + 3] - points[i + 1], l = Math.hypot(dx, dz) || 1, x = points[i] + dx / 2, z = points[i + 1] + dz / 2;
  return [3, -3].some((side) => WIRE.has(plan.ground(x - (dz / l) * side, z + (dx / l) * side)));
}

function fence(path: Path, h: number, dice: number, solid: SolidWriter, screens: MeshWriter, boxes: Boxes): void {
  if (dice < 0.45) {
    // Wire mesh between steel posts, on a low concrete strip.
    screen(screens, path, 0, 0.05, h, SCREEN.mesh, hexRgb(dice < 0.2 ? '#4c6a55' : '#8f9698'));
  } else {
    const foot = Math.min(0.45, h * 0.3), rgb = dice < 0.7 ? '#23282a' : '#2f4a3c';
    sweep(solid, path, block(0.11, DOWN, foot), dice < 0.8 ? WALLS[2] : ROUGH);
    screen(screens, path, 0, foot + 0.03, h, dice < 0.85 ? SCREEN.bars : SCREEN.ornate, hexRgb(rgb));
  }
  boxes.along(path, 0, 0.06, DOWN, h);
}

const RAIL: Profile = [[0.02, 0.43], [0.09, 0.47], [0.09, 0.53], [0.04, 0.575], [0.04, 0.605], [0.09, 0.65], [0.09, 0.71], [0.02, 0.75]];

/** Steel beam with two waves on both sides of the posts. */
function guardRail(path: Path, h: number, solid: SolidWriter, boxes: Boxes): void {
  const lift = h - 0.75, right = RAIL.map(([r, u]) => [r + 0.05, u + lift] as const), left = RAIL.map(([r, u]) => [-r - 0.05, u + lift] as const).reverse();
  sweep(solid, path, right, STEEL, false);
  sweep(solid, path, left, STEEL, false);
  posts(path, 4, 0.1, h - 0.02, solid, STEEL);
  boxes.along(path, 0, 0.14, DOWN, h);
}

function hedge(path: Path, h: number, plan: Plan, solid: SolidWriter, boxes: Boxes): void {
  const x: number[] = [], y: number[] = [], z: number[] = [], n = Math.max(1, Math.round(path.length / 1.6));
  for (let k = 0; k <= n; k++) {
    const p = pointAt(path, (path.length * k) / n), r = hash2(Math.round((plan.tile.x + p.x) * 3), Math.round((plan.tile.z + p.z) * 3), 91);
    x.push(p.x), y.push(p.y + (r - 0.5) * 0.16), z.push(p.z);
  }
  const line = { x, y, z, s: x.map((_, i) => (path.length * i) / n), side: new Float64Array(x.length * 2), length: path.length };
  for (let i = 0; i <= n; i++) {
    const p = pointAt(path, line.s[i]), wide = 0.85 + 0.35 * hash2(Math.round((plan.tile.x + p.x) * 3), Math.round((plan.tile.z + p.z) * 3), 92);
    line.side[i * 2] = Math.cos(p.yaw) * wide;
    line.side[i * 2 + 1] = -Math.sin(p.yaw) * wide;
  }
  sweep(solid, line, [[0.36, -0.2], [0.44, h * 0.45], [0.36, h * 0.9], [0.16, h], [-0.16, h], [-0.36, h * 0.9], [-0.44, h * 0.45], [-0.36, -0.2]], HEDGE, true, [120, 200, 255, 255, 255, 200, 120]);
  boxes.along(path, 0, 0.35, DOWN, h);
}

/**
 * Late Roman masonry: bands of brick between courses of stone, a broken top with what is left of the battlements.
 * Thickness grows with the height.
 */
function cityWall(path: Path, height: number, plan: Plan, solid: SolidWriter, boxes: Boxes): void {
  const wx0 = plan.tile.x + path.x[0], wz0 = plan.tile.z + path.z[0], kind = OLD_WALLS.find((w) => wx0 > w.x0 && wx0 < w.x1 && wz0 > w.z0 && wz0 < w.z1) ?? BYZANTINE;
  const h = Math.min(height, kind.tallest);
  const half = Math.min(2.4, 0.5 + h * 0.13), step = 3.2, n = Math.max(1, Math.round(path.length / step));
  const x: number[] = [], y: number[] = [], z: number[] = [], tops: number[] = [];
  for (let k = 0; k <= n; k++) {
    const p = pointAt(path, (path.length * k) / n), wx = plan.tile.x + p.x, wz = plan.tile.z + p.z;
    const slow = kind.kept === 1 ? 1 : hash2(Math.floor(wx / 23), Math.floor(wz / 23), 93), r = hash2(Math.round(wx), Math.round(wz), 94);
    x.push(p.x), y.push(p.y), z.push(p.z);
    tops.push(h * (slow < 0.3 ? 0.72 : 0.97) + (r - 0.5) * (slow < 0.3 ? 1.3 : 0.25));
  }
  const line = { ...path, x, y, z, s: x.map((_, i) => (path.length * i) / n), side: new Float64Array(x.length * 2) };
  for (let i = 0; i <= n; i++) {
    const p = pointAt(path, line.s[i]);
    line.side[i * 2] = Math.cos(p.yaw), line.side[i * 2 + 1] = -Math.sin(p.yaw);
  }
  // Every stretch has its own top, so the outline is ragged like the real one.
  const P = (i: number, right: number, up: number): readonly [number, number, number] => [x[i] + line.side[i * 2] * right, y[i] + up, z[i] + line.side[i * 2 + 1] * right];
  for (let i = 0; i < n; i++) {
    const a = tops[i], b = tops[i + 1], s = line.s[i], kept = hash2(Math.floor((plan.tile.x + x[i]) / 19), Math.floor((plan.tile.z + z[i]) / 19), 95) < kind.kept, face = kept ? kind.face : LAND_CORE;
    solid.quad(P(i, half, -0.8), P(i + 1, half, -0.8), P(i + 1, half * 0.94, b), P(i, half * 0.94, a), face, s, y[i] - 0.8);
    solid.quad(P(i + 1, -half, -0.8), P(i, -half, -0.8), P(i, -half * 0.94, a), P(i + 1, -half * 0.94, b), face, -s, y[i + 1] - 0.8);
    solid.quad(P(i, half * 0.94, a), P(i + 1, half * 0.94, b), P(i + 1, -half * 0.94, b), P(i, -half * 0.94, a), LAND_CORE, s);
    // Battlements stand where the wall kept its full height.
    if (a > h * 0.9 && b > h * 0.9 && kept && hash2(i, Math.round(path.x[0]), 97) < 0.8) {
      const p = pointAt(path, (line.s[i] + line.s[i + 1]) / 2), c = line.side[i * 2] * (half * 0.94 - 0.3), k = line.side[i * 2 + 1] * (half * 0.94 - 0.3);
      solid.box(p.x + c, p.y + Math.min(a, b) - 0.15, p.z + k, 0.6, 1.35, 1.7, p.yaw, LAND_TOP);
    }
  }
  for (const i of [0, n]) {
    const f = i === 0 ? 1 : -1;
    solid.quad(P(i, -half * f, -0.8), P(i, half * f, -0.8), P(i, half * f * 0.94, tops[i]), P(i, -half * f * 0.94, tops[i]), kind.face);
  }
  boxes.along(path, 0, half, -0.8, h);
}
