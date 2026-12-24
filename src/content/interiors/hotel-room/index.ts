import type { InteriorDef } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3, W = -2.6, E = 2.6, N = -4, S = 3.4;
const PAPER = '#8b4a43', CREAM = '#efe5cf', PANEL = '#5e3d29', VELVET = '#31504a';

/** Room on the fifth floor of an old Pera hotel: panelling, velvet, a view over the Golden Horn. */
const plan: RoomPlan = {
  floors: [
    { min: [W, N], max: [E, 0.9], mat: 'carpet', tint: '#6d3632', h: H, ceiling: { mat: 'white', tint: '#f3ecdc', rose: true } },
    { min: [-0.5, 0.9], max: [E, S], mat: 'carpet', tint: '#6d3632', h: H },
    { min: [W, 0.9], max: [-0.5, S], mat: 'marble', tint: '#d8d4c9', h: H },
  ],
  walls: [
    { from: [E, N], to: [W, N], h: H, t: 0.34, tint: PAPER, dado: { h: 0.9, mat: 'wood-dark', tint: PANEL }, trim: CREAM, openings: [{ x: 1.45, y: 0.5, w: 1.25, h: 2.1, curtain: VELVET, net: true }, { x: 3.75, y: 0.5, w: 1.25, h: 2.1, curtain: VELVET, net: true }] },
    { from: [W, N], to: [W, 0.9], h: H, tint: PAPER, dado: { h: 0.9, mat: 'wood-dark', tint: PANEL }, trim: CREAM },
    { from: [W, 0.9], to: [W, S], h: H, mat: 'tile-white', tint: '#e9ece6', trim: null },
    { from: [W, S], to: [E, S], h: H, tint: CREAM, trim: CREAM },
    { from: [E, S], to: [E, N], h: H, tint: PAPER, dado: { h: 0.9, mat: 'wood-dark', tint: PANEL }, trim: CREAM },
    { from: [W, 0.9], to: [-0.5, 0.9], h: H, t: 0.12, tint: PAPER, inner: true, trim: CREAM },
    { from: [-0.5, S], to: [-0.5, 0.9], h: H, t: 0.12, tint: PAPER, inner: true, trim: CREAM, openings: [{ x: 1.7, w: 0.82, h: 2.15, frame: PANEL }] },
  ],
};

const furniture: Furnishing[] = [
  { kind: 'bed', at: [W + 0.03, -1.75], yaw: WEST, w: 1.8, color: PANEL, color2: VELVET },
  { kind: 'drawers', at: [W + 0.03, -3.0], yaw: WEST, w: 0.5, h: 0.58, d: 0.42, color: PANEL },
  { kind: 'drawers', at: [W + 0.03, -0.5], yaw: WEST, w: 0.5, h: 0.58, d: 0.42, color: PANEL },
  { kind: 'picture', at: [W + 0.02, 1.55, -1.75], yaw: WEST, w: 0.95, h: 0.6, color: '#c7b68f' },
  { kind: 'rug', at: [0.35, -1.6], w: 1.5, d: 2.3, color: '#2f4a5f', color2: '#dcc793' },
  { kind: 'armchair', at: [1.15, -3.45], yaw: PI + 0.5, color: VELVET },
  { kind: 'armchair', at: [-0.4, -3.45], yaw: PI - 0.5, color: VELVET },
  { kind: 'coffee-table', at: [0.38, -3.0], w: 0.6, d: 0.45 },
  { kind: 'desk', at: [E - 0.02, -2.75], yaw: EAST, w: 1.2, color: PANEL },
  { kind: 'chair', at: [E - 0.8, -2.85], yaw: PI / 2, color2: '#a8432f' },
  { kind: 'mirror', at: [E - 0.02, 1.25, -2.75], yaw: EAST, w: 0.6, h: 0.9 },
  { kind: 'radiator', at: [0.3, N + 0.02], yaw: NORTH, w: 0.6 },
  { kind: 'suitcase', at: [2.2, 0.75], yaw: EAST },
  { kind: 'picture', at: [-0.38, 1.6, 2.9], yaw: WEST, w: 0.4, h: 0.5, color: '#8fb1bd' },
  { kind: 'shoe-rack', at: [2.05, S - 0.02], yaw: SOUTH, w: 0.75 },
  { kind: 'plant', at: [2.2, 0, -3.65], h: 1.2, color: '#c9b78f' },
  { kind: 'towel-rail', at: [-1.85, 1.3, 1.03], yaw: NORTH, w: 0.7 },
  { kind: 'bath-mat', at: [-1.3, 2.0], w: 0.7, d: 0.45, color: '#e9e2d0' },
];

export default {
  id: 'hotel-room',
  name: { tr: 'Tepebaşı’nda otel odası', en: 'Hotel room in Tepebaşı' },
  size: { x: 5.9, y: 3.3, z: 8 },
  spawn: { position: [0.95, 0.02, 2.6], yaw: 0 },
  view: { scene: 'golden-horn', height: 72, headingDeg: 218 },
  door: { at: [41.03107, 28.97414], headingDeg: 309 },
  price: { night: 2500 },
  plan,
  furniture,

  build(b) {
    // Bathroom tiles on the inner walls with a black line.
    for (const [x, z, w, ry] of [[-1.55, S, 2.1, SOUTH], [-1.55, 1.02, 2.1, NORTH]] as const) b.at({ x, z, ry }, (c) => c.mat('tile-white', '#e9ece6').box(w, 2.1, 0.012, { z: -0.006 }).mat('black').box(w, 0.03, 0.016, { y: 2.1, z: -0.008 }));
    // Welcome card, robe on a hook, the "do not disturb" hanger on the door handle.
    b.at({ x: E - 0.35, y: 0.75, z: -2.3, ry: 0.5 }, (c) => c.mat('paper', '#fbf6e8').at({ rx: 0.25 }, (k) => k.box(0.12, 0.16, 0.003).mat('gold').box(0.06, 0.004, 0.004, { y: 0.11 })));
    b.mat('fabric', '#f4f0e6').at({ x: -0.72, y: 0.62, z: 1.2, ry: EAST }, (c) => c.box(0.42, 1.15, 0.12, { round: 0.05, taper: [0.7, 0.8] }));

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 0.95, 0, S - 0.02);
    f('television', E - 0.02, 0, -1.2, EAST);
    f('bed', W + 0.05, 0.52, -1.75, WEST);
    f('seat.arm1', 1.0, 0.5, -3.05, PI + 0.5);
    f('seat.arm2', -0.25, 0.5, -3.05, PI - 0.5);
    f('seat.desk', E - 0.8, 0.48, -2.85, WEST);
    f('wardrobe', -1.55, 0, 0.76);
    f('mirror', E - 0.02, 0, -2.75, EAST);
    f('radio', W + 0.12, 0.583, -0.42, WEST);
    f('shower', W + 0.47, 0, S - 0.03);
    f('basin', W + 0.02, 0, 1.75, WEST);
    f('toilet', -0.95, 0, S - 0.03);

    f('lamp-ceiling.room', 0, H - 0.04, -1.55);
    f('lamp-table.room', W + 0.24, 0.583, -3.0, WEST);
    f('lamp-table.desk', E - 0.2, 0.75, -3.15, EAST);
    f('lamp-wall.hall', E - 0.02, 1.9, 1.9, EAST);
    f('lamp-wall.bath', W + 0.02, 2.05, 1.75, WEST);
    f('switch.room', 0.36, 1.15, S - 0.02);
    f('switch.desk', E - 0.02, 1.1, -1.98, EAST);
    f('switch.hall', 1.55, 1.15, S - 0.02);
    f('switch.bath', -0.37, 1.15, 2.4, WEST);
    f('daylight.room', 0, 1.6, N + 0.8);
  },
  interactables: () => [],
} satisfies InteriorDef;
