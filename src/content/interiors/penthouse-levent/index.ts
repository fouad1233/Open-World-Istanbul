import type { InteriorDef } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.1, W = -7.4, E = 6.4, N = -4.8, S = 3.8;
const WALL = '#d9d6cf', DARK = '#22282c', OAK = '#8f7355';

/** 68th floor: two sides are only glass, the rest is kept dark and quiet. */
const plan: RoomPlan = {
  floors: [
    { min: [W, N], max: [1.6, S], mat: 'parquet', tint: OAK, h: H, ceiling: { mat: 'plaster', tint: '#e9e7e1' } },
    { min: [1.6, N], max: [E, 0.6], mat: 'carpet', tint: '#8c8f8c', h: H, ceiling: { mat: 'plaster', tint: '#e9e7e1' } },
    { min: [1.6, 0.6], max: [E, S], mat: 'marble', tint: '#4a4f52', h: H, ceiling: { mat: 'plaster', tint: '#e9e7e1' } },
  ],
  walls: [
    { from: [E, N], to: [W, N], h: H, t: 0.2, mat: 'metal-plate', tint: DARK, trim: null, openings: [{ x: 2.4, y: 0.06, w: 4.6, h: 2.95, fit: 'pane', frame: DARK, curtain: '#a9a598' }, { x: 9.3, y: 0.06, w: 8.7, h: 2.95, fit: 'pane', frame: DARK }] },
    { from: [W, N], to: [W, S], h: H, t: 0.2, mat: 'metal-plate', tint: DARK, trim: null, openings: [{ x: 2.9, y: 0.06, w: 5.6, h: 2.95, fit: 'pane', frame: DARK }] },
    { from: [W, S], to: [E, S], h: H, tint: WALL, trim: null },
    { from: [E, S], to: [E, N], h: H, tint: '#59636a', trim: null },
    { from: [1.6, S], to: [1.6, N], h: H, t: 0.16, tint: WALL, trim: null, inner: true, openings: [{ x: 1.0, w: 0.95, h: 2.4, frame: DARK }, { x: 4.9, w: 1.05, h: 2.4, frame: DARK }] },
    { from: [1.76, 0.6], to: [E, 0.6], h: H, t: 0.14, mat: 'wood-dark', tint: '#5a4434', trim: null, inner: true },
  ],
};

const furniture: Furnishing[] = [
  /* Living */
  { kind: 'rug', at: [-3.6, -2.4], w: 3.6, d: 2.5, color: '#4d565b', color2: '#8b9091' },
  { kind: 'low-sofa', at: [-3.6, -0.55], yaw: SOUTH, w: 3, color: '#cfcabd', color2: '#2f4a5a' },
  { kind: 'low-sofa', at: [0.35, -2.5], yaw: EAST, w: 1.9, color: '#cfcabd', color2: '#b8863b' },
  { kind: 'marble-table', at: [-3.6, -2.35], w: 1.4, d: 0.8 },
  { kind: 'book-pile', at: [-3.95, 0.36, -2.3], yaw: 0.3 },
  { kind: 'tea-tray', at: [-3.2, 0.36, -2.4] },
  { kind: 'telescope', at: [-6.4, -3.9], yaw: 0.5 },
  { kind: 'plant', at: [1.05, -4.25], h: 1.8, color: '#2c3135', color2: '#38664a' },
  { kind: 'plant', at: [-6.9, 1.5], h: 1.5, color: '#2c3135', color2: '#38664a' },
  { kind: 'canvas', at: [1.42, 1.15, 0.75], yaw: EAST, w: 1.5, h: 1.1 },
  /* Kitchen, dining */
  { kind: 'island', at: [-3.6, 1.75], w: 2.6 },
  { kind: 'fruit-bowl', at: [-3.7, 0.915, 1.75] },
  { kind: 'fitted-wall', at: [-6.05, S - 0.02], yaw: SOUTH, w: 1.7, h: 2.5 },
  { kind: 'counter', at: [-4.73, S - 0.02], yaw: SOUTH, w: 0.9, color: DARK, color2: '#cfcac0' },
  { kind: 'counter', at: [-1.99, S - 0.02], yaw: SOUTH, w: 0.9, color: DARK, color2: '#cfcac0' },
  { kind: 'wall-cupboard', at: [-3.35, 1.55, S - 0.02], yaw: SOUTH, w: 3.6, h: 0.8, color: DARK },
  { kind: 'worktop-things', at: [-4.73, 0.88, S - 0.02], yaw: SOUTH, w: 0.8 },
  { kind: 'table', at: [-0.55, 1.45], w: 1.5, d: 0.8, color: '#3a2c22' },
  { kind: 'chair', at: [-0.9, 0.82], yaw: PI, color: '#2c241e', color2: '#7a8a8c' },
  { kind: 'chair', at: [-0.2, 0.82], yaw: PI, color: '#2c241e', color2: '#7a8a8c' },
  { kind: 'chair', at: [-0.9, 2.08], color: '#2c241e', color2: '#7a8a8c' },
  { kind: 'chair', at: [-0.2, 2.08], color: '#2c241e', color2: '#7a8a8c' },
  { kind: 'shoe-rack', at: [1.35, S - 0.02], yaw: SOUTH, w: 0.4 },
  /* Bedroom */
  { kind: 'bed', at: [E - 0.03, -2.1], yaw: EAST, w: 1.9, color: '#3a2c22', color2: '#58666d' },
  { kind: 'drawers', at: [E - 0.03, -3.45], yaw: EAST, w: 0.55, h: 0.5, d: 0.42, color: '#3a2c22' },
  { kind: 'drawers', at: [E - 0.03, -0.75], yaw: EAST, w: 0.55, h: 0.5, d: 0.42, color: '#3a2c22' },
  { kind: 'canvas', at: [E - 0.03, 1.45, -2.1], yaw: EAST, w: 1.7, h: 0.9, color2: '#7a3b2c' },
  { kind: 'armchair', at: [2.3, -4.2], yaw: PI + 0.7, color: '#58666d' },
  /* Bath */
  { kind: 'towel-rail', at: [3.0, 1.35, 0.74], yaw: NORTH, w: 0.8 },
  { kind: 'bath-mat', at: [4.6, 2.2], w: 1, d: 0.55, color: '#d9d6cf' },
  { kind: 'plant', at: [E - 0.45, 1.05], h: 1.1, color: '#d9d6cf' },
];

export default {
  id: 'penthouse-levent',
  name: { tr: 'Levent’teki çatı katı', en: 'The penthouse in Levent' },
  size: { x: 14.4, y: 3.4, z: 9.2 },
  spawn: { position: [0.45, 0.02, 2.95], yaw: 0.25 },
  view: { scene: 'skyline', height: 262, headingDeg: 172 },
  door: { at: [41.0791, 29.0108], headingDeg: 90 },
  price: { buy: 640_000 },
  stock: { 'toast-raw': 2, 'chicken-raw': 1, 'macaroni-tray': 1, 'white-cheese': 1, ayran: 1 },
  plan,
  furniture,
  cabinet: DARK,

  build(b) {
    b.at({ x: -3.35, z: S, ry: SOUTH }, (c) => c.mat('marble', '#3b4043').box(3.7, 0.64, 0.02, { y: 0.88, z: -0.01 }));
    // Light coves: a glowing line where the ceiling meets the walls.
    b.mat('lamp', '#ffd2a0').box(8.6, 0.02, 0.03, { x: -2.9, y: H - 0.05, z: S - 0.06 }).box(0.03, 0.02, 5.1, { x: E - 0.06, y: H - 0.05, z: -2.1 }).box(0.03, 0.02, 4.5, { x: 1.38, y: H - 0.05, z: -2.2 });
    b.mat('plaster', '#e9e7e1').box(8.8, 0.09, 0.05, { x: -2.9, y: H - 0.09, z: S - 0.12 }).box(0.05, 0.09, 5.2, { x: E - 0.12, y: H - 0.09, z: -2.1 }).box(0.05, 0.09, 4.6, { x: 1.31, y: H - 0.09, z: -2.2 });
    b.at({ x: 4.0, z: S, ry: SOUTH }, (c) => c.mat('marble', '#5c6266').box(4.7, 2.5, 0.02, { z: -0.01 }));
    // Free-standing bath with brass tap.
    b.at(3.1, 0, 1.5, (c) => {
      c.mat('white').at({ s: [1.9, 1, 1] }, (k) => k.lathe([[0.3, 0], [0.37, 0.12], [0.42, 0.5], [0.445, 0.58], [0.415, 0.58], [0.38, 0.45], [0.3, 0.16], [0, 0.12]], { segments: 40 })).collideBox(1.6, 0.58, 0.8);
      c.mat('brass').tube([[0, 0, 0.55], [0, 0.95, 0.55], [0, 1.0, 0.5], [0, 0.95, 0.3]], 0.016);
    });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 0.45, 0, S - 0.02);
    f('fridge', -1.2, 0, S - 0.02);
    f('cooker', -2.74, 0, S - 0.03);
    f('sink', -3.77, 0, S - 0.02);
    f('bin', -5.05, 0, 2.5, WEST);
    f('table', -0.55, 0.755, 1.45);
    f('seat.1', -0.9, 0.48, 0.82, PI);
    f('seat.2', -0.2, 0.48, 0.82, PI);
    f('seat.3', -0.9, 0.48, 2.08);
    f('seat.4', -0.2, 0.48, 2.08);
    f('seat.sofa1', -4.4, 0.45, -1.15);
    f('seat.sofa2', -3.4, 0.45, -1.15);
    f('seat.side', -0.3, 0.45, -2.3, EAST);
    f('cat', -2.65, 0.44, -1.2, 0.5);
    f('television', 1.8, 0, -2.4, WEST);
    f('radio', -5.0, 0.88, 3.3, 0.3);
    f('bed', E - 0.05, 0.52, -2.1, EAST);
    f('wardrobe', 4.0, 0, 0.44);
    f('mirror', 5.0, 0, S - 0.04);
    f('shower', 3.55, 0, S - 0.04);
    f('basin', 5.0, 0, S - 0.04);
    f('toilet', 5.95, 0, S - 0.04);

    f('lamp-floor.living', -5.5, 0, -0.7, SOUTH);
    f('lamp-floor.living.2', 0.9, 0, -0.95, EAST);
    f('lamp-ceiling.kitchen', -3.6, H - 0.05, 1.75);
    f('lamp-ceiling.kitchen.2', -0.55, H - 0.05, 1.45);
    f('lamp-table.bedroom', E - 0.25, 0.503, -3.45, EAST);
    f('lamp-table.bedroom.2', E - 0.25, 0.503, -0.75, EAST);
    f('lamp-wall.bath', 5.0, 2.1, S - 0.04);
    f('switch.living', 1.0, 1.15, S - 0.02);
    f('switch.kitchen', 1.42, 1.15, 2.05, EAST);
    f('switch.bedroom', 1.78, 1.15, -0.35, WEST);
    f('switch.bath', 1.78, 1.15, 2.05, WEST);
    f('daylight.living', -3.6, 1.8, N + 0.9);
    f('daylight.living.2', W + 0.9, 1.8, -1.9);
    f('daylight.bedroom', 4.0, 1.8, N + 0.9);
  },
  interactables: () => [],
} satisfies InteriorDef;
