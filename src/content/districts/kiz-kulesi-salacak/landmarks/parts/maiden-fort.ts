import type { ModelBuilderApi, OpeningSpec, Vec3 } from '@contracts';
import { PlanLine, cannon, drawWall, type WallOpening } from '@kit/fortress/index.ts';
import { drawProp } from '@kit/props/index.ts';
import { hallWall } from '@kit/waterfront/index.ts';
import { CREAM, HALF, QUAY } from './maiden-tower.ts';

/** Outer faces of the fort. */
const WEST = -10.5, NORTH = -15.2, EAST = 10.7, WALK = 6.4, T = 1.4;

/** Court walls with embrasures and battlements, wooden wall walk with stairs, entrance house. */
export function fort(b: ModelBuilderApi): void {
  walls(b);
  if (b.detail) wallWalk(b);
  if (b.lod < 2) court(b);
  house(b);
}

function walls(b: ModelBuilderApi): void {
  const e = -HALF - NORTH, n = HALF - WEST, w = HALF - NORTH, west = e + n + w;   // running length at the corners
  const gun = (s: number): WallOpening => ({ s, y: QUAY + 0.45, w: 0.95, h: 0.95, depth: 0.9, ring: 0.22 });
  const slit = (s: number, y = 3.9): WallOpening => ({ s, y: QUAY + y, w: 0.3, h: 0.6, shape: 'rect', depth: 0.5, ring: 0 });
  const openings: WallOpening[] = [
    ...[2.4, 5, 7.6, 12, 15.5].map((d) => gun(west - d)), gun(west + 2.5), gun(e + 4), gun(e + 9),
    ...[1.8, 5.6, 9.5, 14].map((d) => slit(west - d)), slit(west + 1.6), slit(west + 4), slit(e + 6.5),
    { s: west - HALF - WEST - 1.05, y: QUAY, w: 1.15, h: 2.4, kind: 'through', shape: 'rect', ring: 0 },   // gate next to the tower
  ];
  const path: Vec3[] = [[HALF, QUAY, -HALF], [HALF, QUAY, NORTH], [WEST, QUAY, NORTH], [WEST, QUAY, HALF], [-HALF, QUAY, HALF]];
  const line = new PlanLine(path), top = QUAY + WALK;
  drawWall(b, { line, top: () => top, style: CREAM, thickness: T, datum: QUAY, openings, worn: 0.02, seed: 1510 });
  battlements(b, line, top);
  // Five walls, the gate stays open.
  const gate = [-5.48, -4.32] as const, h = WALK + 0.8, o = { y: QUAY };
  b.collideBox(T, h, -HALF - NORTH, { ...o, x: HALF - T / 2, z: (NORTH - HALF) / 2 }).collideBox(HALF - WEST, h, T, { ...o, x: (HALF + WEST) / 2, z: NORTH + T / 2 });
  b.collideBox(T, h, HALF - NORTH, { ...o, x: WEST + T / 2, z: (HALF + NORTH) / 2 }).collideBox(gate[0] - WEST, h, T, { ...o, x: (gate[0] + WEST) / 2, z: HALF - T / 2 });
  b.collideBox(-HALF - gate[1], h, T, { ...o, x: (gate[1] - HALF) / 2, z: HALF - T / 2 }).collideBox(gate[1] - gate[0], h - 2.4, T, { x: (gate[0] + gate[1]) / 2, y: QUAY + 2.4, z: HALF - T / 2 });
}

/** Low parapet with stone merlons under caps of red brick. */
function battlements(b: ModelBuilderApi, line: PlanLine, top: number): void {
  const places = line.corners.slice(1).flatMap((e, i) => line.spread(1.65, line.corners[i]!, e)).map((s) => line.frame(s, top, 0.02));
  b.instances(places, (c) => {
    if (c.lod === 2) { c.mat('brick', '#b8745a').box(0.98, 1.2, 0.55, { z: 0.28, skip: 'b' }); return; }
    c.mat('rubble-wall', '#d6cab0').box(1.72, 0.62, 0.55, { y: -0.2, z: 0.28, skip: 'b' }).box(0.98, 0.62, 0.55, { y: 0.4, z: 0.28, skip: 'b' });
    c.mat('brick', '#b8745a').box(1.08, 0.13, 0.68, { y: 1.02, z: 0.28 });
    c.at({ y: 1.15, z: 0.28 }, () => void c.roof('gable', 1.02, 0.62, 0.16, { overhang: 0.03 }));
  });
}

/** Boards along the north and west wall, level with the crest, and the flight that leads up to them. */
function wallWalk(b: ModelBuilderApi): void {
  const y = QUAY + WALK, x0 = WEST + T, z0 = NORTH + T, w = 1.2, stair = x0 + w + 0.6, steps = 35, run = 0.27, foot = z0 + w + steps * run;
  b.solid(() => {
    b.mat('wood-deck', '#a98a63').box(w, 0.12, HALF - T - z0, { x: x0 + w / 2, y: y - 0.12, z: (HALF - T + z0) / 2 }).box(HALF - T - x0, 0.12, w, { x: (HALF - T + x0) / 2, y: y - 0.12, z: z0 + w / 2 });
    b.at({ x: stair, y: QUAY, z: foot, ry: Math.PI }, () => void b.stairs(1.1, WALK / steps, run, steps));
  });
  b.mat('wood-dark', '#7a5c3e');
  for (let z = z0 + w; z < HALF - T; z += 2.6) b.box(0.16, WALK - 0.12, 0.16, { x: x0 + w - 0.1, y: QUAY, z }).box(w, 0.2, 0.12, { x: x0 + w / 2, y: y - 0.32, z });
  for (let x = stair + 1.2; x < HALF - T; x += 2.6) b.box(0.16, WALK - 0.12, 0.16, { x, y: QUAY, z: z0 + w - 0.1 }).box(0.12, 0.2, w, { x, y: y - 0.32, z: z0 + w / 2 });
  b.mat('wood-light', '#b08d63').balustrade([[x0 + w, y, HALF - T], [x0 + w, y, z0 + w + 0.1]], { style: 'bars', step: 0.16, h: 0.95 });
  b.balustrade([[stair + 0.6, y, z0 + w], [HALF - T, y, z0 + w]], { style: 'bars', step: 0.16, h: 0.95 });
  b.balustrade([[stair + 0.55, QUAY, foot], [stair + 0.55, y, z0 + w]], { style: 'bars', step: 0.16, h: 0.95 });
}

/** The court: stone floor, a gun on show, tables of the small museum cafe. */
function court(b: ModelBuilderApi): void {
  b.mat('paving-slab', '#c9bea8').box(HALF - WEST - 2 * T + 0.1, 0.03, HALF - NORTH - 2 * T + 0.1, { x: (HALF + WEST) / 2, y: QUAY, z: (HALF + NORTH) / 2 });
  if (!b.detail) return;
  b.at({ x: -0.4, y: QUAY, z: -6.6, ry: 0.35 }, () => cannon(b, { kind: 'carriage' }));
  for (const [x, z, ry] of [[-2.8, -10.4, 0.4], [0.6, -10.6, 1.2]] as const) drawProp(b, 'tea-house-set', { x, y: QUAY, z, ry });
  b.light([-3, QUAY + 3.2, -9], { color: '#ffcf96', intensity: 90, range: 13, when: 'night' });
}

/** White entrance house along the east side: tiled roof, wooden shutters, porch in the middle. */
function house(b: ModelBuilderApi): void {
  const w = EAST - HALF, d = HALF - NORTH, h = 3.5, white = '#f2eee5', x = (EAST + HALF) / 2, z = (HALF + NORTH) / 2;
  const win = (at: number): OpeningSpec => ({ x: at, y: 1, w: 0.95, h: 1.45, window: { panes: [2, 3], frame: 'wood-light', surround: b.detail ? 0.08 : 0, shutters: b.detail ? 2.7 : 0, shutter: 'wood-light' } });
  b.at(x, QUAY, z, () => {
    if (b.lod === 2) b.mat('stucco-white', white).box(w, h, d);
    else {
      const o = { mat: 'stucco-white', color: white, t: 0.3 };
      b.at({ x: w / 2, ry: -Math.PI / 2 }, () => hallWall(b, d, h, [2, 4, 6].flatMap((s) => [win(s), win(d - s)]).concat({ x: d / 2, y: 0, w: 1.7, h: 2.5 }), o));
      b.at({ z: -d / 2 }, () => hallWall(b, w, h, [win(w / 2)], o));
      b.at({ z: d / 2, ry: Math.PI }, () => hallWall(b, w, h, [], o));
      b.mat('wood-deck', '#a98a63').box(w - 0.2, 0.04, d - 0.2);
      for (const s of [1, -1]) b.mat('stucco-white', white).at({ z: s * (d / 2 - 0.02), y: h, ry: s > 0 ? Math.PI : 0 }, () => void b.polygon([[-w / 2, 0, 0], [0, 1.75, 0], [w / 2, 0, 0]]));
    }
    b.mat('roof-tile', '#c8674a').roof('gable', d, w, 1.75, { y: h, ry: Math.PI / 2, overhang: 0.45 });
    if (b.lod === 2) return;
    // Porch on four posts with its own little gable.
    b.at(w / 2 + 1.1, 0, 0, () => {
      b.mat('roof-tile', '#c8674a').at({ x: -0.6 }, () => void b.roof('gable', 3.6, 3, 1, { y: 2.85, overhang: 0.25 }));
      b.mat('stucco-white', '#f7f4ec');
      for (const s of [1, -1]) b.box(0.26, 2.85, 0.26, { x: 0.85, z: s * 1.25 }).box(0.12, 0.3, 2.6, { x: 0.85, y: 2.6 });
      b.mat('marble').box(2.4, 0.12, 3).anchor('door.main', [2, 0, 0], -Math.PI / 2);
      if (b.detail) b.sign('KIZ KULESİ', 1.9, 0.34, { x: 1.0, y: 2.6, ry: -Math.PI / 2, background: '#f7f4ec', color: '#5a3b20', font: 'serif', glow: 0.5 });
      b.light([0, 2.5, 0], { color: '#ffcf96', intensity: 70, range: 9, when: 'night' });
    });
    if (!b.detail) return;
    // Museum hall: a counter, two seats, warm light.
    b.at({ x: -1.6 }, () => void b.mat('wood-dark', '#6b4a2f').box(1.1, 1.05, 3.6, { bevel: 0.02 }).collideBox(1.1, 1.05, 3.6));
    for (const s of [1, -1]) drawProp(b, 'bench-flat', { x: 0.4, y: 0.04, z: s * 6, ry: Math.PI / 2 });
    b.light([0, 2.9, 0], { color: '#ffd8a4', intensity: 110, range: 13 });
  });
}
