import type { InteriorDef } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 2.5, W = -2.6, E = 2.6, N = -3.6, S = 3;
const LIME = '#e9dfc8', BLUE = '#5f8ea3', BOARD = '#7b5236', CURTAIN = '#a8483a';

/** A wooden house one room wide, as the row houses of Balat: low beams, everything within reach of the stove. */
const plan: RoomPlan = {
  floors: [
    { min: [W, N], max: [E, 0.4], mat: 'wood-deck', tint: BOARD, h: H, ceiling: { mat: 'wood-painted', tint: '#e9e3d2', beams: 7 } },
    { min: [W, 0.4], max: [0.4, S], mat: 'wood-deck', tint: BOARD, h: H, ceiling: { mat: 'wood-painted', tint: '#e9e3d2', beams: 4 } },
    { min: [0.4, 0.4], max: [E, 1.3], mat: 'wood-deck', tint: BOARD, h: H },
    { min: [0.4, 1.3], max: [E, S], mat: 'terrazzo', tint: '#cfc8b6', h: H },
  ],
  walls: [
    {
      from: [E, N], to: [W, N], h: H, t: 0.22, mat: 'stucco-white', tint: LIME, trim: '#e4dcc8', dado: { h: 0.95, mat: 'wood-painted', tint: BLUE }, openings: [
        { x: 2.55, y: 0.78, w: 0.86, h: 1.35, curtain: CURTAIN, net: true, frame: '#f2eee2' },
        { x: 4.0, y: 0.78, w: 0.86, h: 1.35, curtain: CURTAIN, net: true, frame: '#f2eee2' },
      ],
    },
    { from: [W, N], to: [W, 0.4], h: H, t: 0.22, mat: 'stucco-white', tint: LIME, trim: '#e4dcc8', dado: { h: 0.95, mat: 'wood-painted', tint: BLUE } },
    { from: [W, 0.4], to: [W, S], h: H, t: 0.22, tint: '#d8c0ae', trim: '#e4dcc8', openings: [] },
    { from: [W, S], to: [E, S], h: H, t: 0.22, tint: '#d9d3c2', trim: '#e4dcc8' },
    { from: [E, S], to: [E, N], h: H, t: 0.22, mat: 'stucco-white', tint: LIME, trim: '#e4dcc8' },
    { from: [W, 0.4], to: [E, 0.4], h: H, t: 0.1, mat: 'stucco-white', tint: LIME, trim: '#e4dcc8', inner: true, openings: [{ x: 4.1, w: 0.95, h: 2.02, fit: 'arch' }] },
    { from: [0.4, S], to: [0.4, 0.5], h: H, t: 0.1, tint: '#d9d3c2', trim: '#e4dcc8', inner: true, openings: [{ x: 2.05, w: 0.7, h: 1.98 }] },
    { from: [0.5, 1.3], to: [E, 1.3], h: H, t: 0.08, mat: 'stucco-white', tint: LIME, trim: '#e4dcc8', inner: true, openings: [{ x: 0.9, w: 0.74, h: 1.98 }] },
  ],
};

const furniture: Furnishing[] = [
  { kind: 'divan', at: [-0.67, N + 0.03], yaw: NORTH, w: 2.75, color: '#9c3b2c' },
  { kind: 'sill-pots', at: [0.05, 0.78, N - 0.06], w: 0.6 },
  { kind: 'sill-pots', at: [-1.4, 0.78, N - 0.06], w: 0.6 },
  { kind: 'stove', at: [W + 0.02, -1.35], yaw: WEST, h: 2.1 },
  { kind: 'rug', at: [-0.7, -1.75], w: 1.9, d: 1.35 },
  { kind: 'table', at: [0.35, -0.75], w: 0.95, d: 0.7, color2: '#e7d7a6' },
  { kind: 'chair', at: [-0.35, -0.72], yaw: PI / 2, color2: '#4f7a86' },
  { kind: 'chair', at: [0.35, -1.36], yaw: PI + 0.2, color2: '#4f7a86' },
  { kind: 'counter', at: [E - 0.02, -2.38], yaw: EAST, w: 0.5, color: '#cdb98f' },
  { kind: 'wall-cupboard', at: [E - 0.02, 1.42, -2.0], yaw: EAST, w: 1.25, h: 0.6, color: '#cdb98f' },
  { kind: 'fruit-bowl', at: [E - 0.3, 0.88, -2.42] },
  { kind: 'drawers', at: [-1.72, 0.37], yaw: SOUTH, w: 0.8, h: 0.72, d: 0.36 },
  { kind: 'picture', at: [-1.72, 1.5, 0.37], yaw: SOUTH, w: 0.34, h: 0.44, color: '#cdbf9f' },
  { kind: 'picture', at: [-0.95, 1.55, 0.37], yaw: SOUTH, w: 0.42, h: 0.32, color: '#8fb1bd' },
  { kind: 'clock', at: [-0.35, 1.62, 0.37], yaw: SOUTH, w: 0.28 },
  { kind: 'copper-pot', at: [-2.3, 0, -0.25], h: 0.32 },
  { kind: 'coat-hooks', at: [E - 0.02, 1.7, -2.98], yaw: EAST, w: 0.72 },
  { kind: 'tea-tray', at: [0.35, 0.756, -0.48] },
  /* Back rooms */
  { kind: 'bed', at: [W + 0.02, 1.12], yaw: WEST, w: 1.15, color: '#7c5230', color2: '#b0604e' },
  { kind: 'picture', at: [W + 0.02, 1.4, 1.12], yaw: WEST, w: 0.5, h: 0.36, color: '#b9c4a4' },
  { kind: 'rug', at: [-0.12, 1.3], w: 0.75, d: 1.5, color: '#7a3030' },
  { kind: 'shoe-rack', at: [E - 0.02, 0.85], yaw: EAST, w: 0.7 },
  { kind: 'towel-rail', at: [0.44, 1.3, 2.35], yaw: WEST, w: 0.5 },
  { kind: 'bath-mat', at: [1.2, 1.95], w: 0.6, d: 0.4, color: '#b0604e' },
];

export default {
  id: 'home-balat',
  name: { tr: 'Balat’taki ahşap ev', en: 'The wooden house in Balat' },
  size: { x: 5.7, y: 2.8, z: 7.1 },
  spawn: { position: [1.6, 0.02, -2.95], yaw: PI * 0.8 },
  view: { scene: 'street', height: 1.4, headingDeg: 340 },
  door: { at: [41.03126, 28.94885], headingDeg: 44 },
  price: { buy: 85_000 },
  stock: { lentils: 2, 'pogaca-dough': 1, 'manti-raw': 1, 'menemen-mix': 1, yoghurt: 1, olives: 1 },
  plan,
  furniture,
  cabinet: '#cdb98f',

  build(b) {
    // Tiles behind stove, basin and shower.
    for (const [x, z, w, ry, h] of [[E, -0.98, 2.75, EAST, 1.38], [E, 2.15, 1.7, EAST, 1.8], [1.5, S, 2.2, SOUTH, 1.8]] as const) {
      b.at({ x, z, ry }, (c) => c.mat('tile-white', '#e6eadf').box(w, h, 0.012, { z: -0.006 }).mat('tile-white', '#a8483a').box(w, 0.04, 0.018, { y: h, z: -0.009 }));
    }
    // Chillies and corn dry on a string over the stove; laundry on the pipe wire.
    b.mat('white').cable([W + 0.05, 2.2, -2.3], [W + 1.6, 2.28, 0.3], 0.1, 0.003);
    for (let i = 0; i < 15; i++) b.at({ x: W + 0.06, y: 1.72 + (i % 5) * 0.045, z: -2.05 + Math.floor(i / 5) * 0.12, rx: b.random(-0.4, 0.4), rz: b.random(-0.4, 0.4) }, (c) => c.mat('food', i % 3 ? '#a3201b' : '#c23a1e').box(0.022, 0.085, 0.022, { taper: 0.3, bevel: 0.006 }));
    b.at({ x: W + 0.95, y: 1.82, z: -0.8, ry: 1.03 }, (c) => c.mat('fabric', '#c9d7d2').box(0.42, 0.36, 0.008));

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 1.85, 0, N + 0.02, NORTH);
    f('sink', E - 0.02, 0, -1.62, EAST);
    f('cooker', E - 0.03, 0, -0.81, EAST);
    f('fridge', E - 0.02, 0, -0.12, EAST);
    f('bin', 0.74, 0, 0.38);
    f('table', 0.35, 0.762, -0.75);
    f('seat.1', -0.35, 0.48, -0.72, PI / 2 + PI);
    f('seat.2', 0.35, 0.48, -1.36, PI);
    f('seat.divan', -0.67, 0.47, N + 0.4, PI);
    f('cat', -1.55, 0.46, N + 0.4, 2.2);
    f('radio', -1.72, 0.723, 0.3);
    f('bed', W + 0.05, 0.52, 1.12, WEST);
    f('wardrobe', -1.7, 0, S - 0.02);
    f('shower', E - 0.48, 0, S - 0.02);
    f('basin', E - 0.02, 0, 1.72, EAST);
    f('toilet', 0.8, 0, S - 0.02);
    f('mirror', E - 0.02, 0, 1.72, EAST);

    f('lamp-ceiling.room', -0.4, H - 0.02, -1.6);
    f('lamp-table.room', -2.0, 0.723, 0.2);
    f('lamp-wall.kitchen', E - 0.36, 1.72, -1.62, EAST);
    f('lamp-bare.room', W + 0.75, 0.45, -1.35);
    f('lamp-ceiling.back', -1.0, H, 2.1);
    f('lamp-wall.bath', 0.44, 1.9, 1.75, WEST);
    f('switch.room', 1.24, 1.15, N + 0.02, NORTH);
    f('switch.kitchen', 0.88, 1.15, 0.38);
    f('switch.back', 0.36, 1.15, 1.5, EAST);
    f('switch.bath', 0.96, 1.15, 1.4, NORTH);
    f('daylight.room', -0.7, 1.45, N + 0.55);
  },
  interactables: () => [],
} satisfies InteriorDef;
