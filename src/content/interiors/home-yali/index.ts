import type { InteriorDef } from '@contracts';
import type { Furnishing, PlanOpening, RoomPlan } from '@contracts/ext/interiors.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.8, W = -7, E = 7, N = -4, S = 3.6;
const SEA = '#c9d8d0', WHITE = '#f5f0e2', FLOOR = '#9a6a40', SILK = '#c7a35a';
const tall = (x: number, curtain?: string): PlanOpening => ({ x, y: 0.42, w: 1.12, h: 2.6, frame: WHITE, net: Boolean(curtain), ...(curtain ? { curtain } : {}) });

/** Waterside mansion: the salon hangs over the Bosphorus with a row of tall windows. */
const plan: RoomPlan = {
  floors: [
    { min: [W, N], max: [-2.9, 0.5], mat: 'parquet', tint: FLOOR, h: H },
    { min: [W, 0.5], max: [-2.9, S], mat: 'marble', tint: '#dfdcd4', h: H },
    { min: [-2.9, N], max: [3.4, S], mat: 'parquet', tint: FLOOR, h: H, ceiling: { mat: 'wood-painted', tint: '#efe8d6', rose: true } },
    { min: [3.4, N], max: [E, S], mat: 'marble', tint: '#d9d6cc', h: H },
  ],
  walls: [
    { from: [E, N], to: [W, N], h: H, t: 0.3, tint: SEA, trim: WHITE, openings: [tall(1.75), tall(4.35, SILK), tall(5.9), tall(7.5), tall(9.1, SILK), tall(11.2, '#7f97a0'), tall(12.8, '#7f97a0')] },
    { from: [W, N], to: [W, S], h: H, tint: '#d9cdb8', trim: WHITE },
    { from: [W, S], to: [E, S], h: H, tint: SEA, trim: WHITE },
    { from: [E, S], to: [E, N], h: H, tint: '#e5dfcd', trim: WHITE },
    { from: [-2.9, N], to: [-2.9, S], h: H, t: 0.14, tint: SEA, trim: WHITE, inner: true, openings: [{ x: 3.5, w: 0.95, h: 2.45 }, { x: 6.4, w: 0.9, h: 2.45 }] },
    { from: [3.4, S], to: [3.4, N], h: H, t: 0.14, tint: SEA, trim: WHITE, inner: true, openings: [{ x: 2.2, w: 1.5, h: 2.7, fit: 'arch' }] },
    { from: [W, 0.5], to: [-3.04, 0.5], h: H, t: 0.12, tint: '#d9cdb8', trim: WHITE, inner: true },
  ],
};

const furniture: Furnishing[] = [
  /* Salon */
  { kind: 'rug', at: [0.25, -1.4], w: 4.2, d: 2.8, color: '#8a2a2c', color2: '#e3d2a4' },
  { kind: 'sofa', at: [0.25, 0.75], yaw: SOUTH, w: 2.5, color: '#2f5560', color2: '#e0c98f' },
  { kind: 'armchair', at: [-2.2, -1.9], yaw: WEST + 0.3, color: '#b08a45' },
  { kind: 'armchair', at: [2.7, -1.9], yaw: EAST - 0.3, color: '#b08a45' },
  { kind: 'coffee-table', at: [0.25, -1.1], w: 1.3, d: 0.7 },
  { kind: 'vitrine', at: [-2.3, S - 0.02], yaw: SOUTH, w: 1.1 },
  { kind: 'drawers', at: [2.5, S - 0.02], yaw: SOUTH, w: 1.2, h: 0.86 },
  { kind: 'mirror', at: [2.5, 1.35, S - 0.02], yaw: SOUTH, w: 0.75, h: 1.15 },
  { kind: 'plant', at: [2.95, -3.5], h: 1.7, color: '#d9d2c2' },
  { kind: 'plant', at: [-2.45, -3.5], h: 1.3, color: '#d9d2c2' },
  { kind: 'picture', at: [-2.88, 1.75, 1.2], yaw: WEST, w: 0.95, h: 0.62, color: '#8fb1bd' },
  { kind: 'picture', at: [3.38, 1.7, -2.6], yaw: EAST, w: 0.7, h: 0.9, color: '#c8b691' },
  { kind: 'bookshelf', at: [3.38, -0.35], yaw: EAST, w: 1.7, h: 2.3, color: '#5b3a25' },
  { kind: 'telescope', at: [1.05, -3.2], yaw: 0.15 },
  { kind: 'shoe-rack', at: [1.3, S - 0.02], yaw: SOUTH, w: 0.75 },
  { kind: 'copper-pot', at: [-1.45, 0, 3.25], h: 0.5 },
  { kind: 'tea-tray', at: [2.3, 0.863, 3.35] },
  /* Kitchen, dining */
  { kind: 'table', at: [5.0, -2.1], w: 1.7, d: 0.95, color2: '#f3eedf' },
  { kind: 'breakfast', at: [5.0, 0.759, -2.1] },
  { kind: 'chair', at: [4.55, -2.85], yaw: PI, color2: '#2f5560' },
  { kind: 'chair', at: [5.45, -2.85], yaw: PI, color2: '#2f5560' },
  { kind: 'chair', at: [4.55, -1.35], color2: '#2f5560' },
  { kind: 'chair', at: [5.45, -1.35], color2: '#2f5560' },
  { kind: 'counter', at: [E - 0.02, 3.13], yaw: EAST, w: 0.9, color: '#dcd3bd' },
  { kind: 'counter', at: [E - 0.02, 0.83], yaw: EAST, w: 0.7, color: '#dcd3bd' },
  { kind: 'wall-cupboard', at: [E - 0.02, 1.5, 2.65], yaw: EAST, w: 1.9, color: '#dcd3bd' },
  { kind: 'worktop-things', at: [E - 0.02, 0.88, 3.1], yaw: EAST, w: 0.85 },
  { kind: 'fruit-bowl', at: [E - 0.3, 0.88, 0.8] },
  { kind: 'washing-machine', at: [4.1, S - 0.02], yaw: SOUTH },
  { kind: 'clock', at: [5.0, 2.1, S - 0.02], yaw: SOUTH, w: 0.4 },
  /* Bedroom */
  { kind: 'bed', at: [W + 0.03, -1.75], yaw: WEST, w: 1.8, color: '#5b3a25', color2: '#8fa9a4' },
  { kind: 'drawers', at: [W + 0.03, -3.1], yaw: WEST, w: 0.55, h: 0.55, d: 0.42, color: '#5b3a25' },
  { kind: 'drawers', at: [W + 0.03, -0.4], yaw: WEST, w: 0.55, h: 0.55, d: 0.42, color: '#5b3a25' },
  { kind: 'book-pile', at: [W + 0.24, 0.55, -3.2], yaw: 0.6 },
  { kind: 'rug', at: [-4.2, -1.75], w: 1.3, d: 2.3, color: '#36566a' },
  { kind: 'picture', at: [W + 0.02, 1.7, -1.75], yaw: WEST, w: 1, h: 0.6, color: '#b9c9bf' },
  { kind: 'armchair', at: [-3.45, -3.5], yaw: PI - 0.7, color: '#7f97a0' },
  /* Hamam-like bath */
  { kind: 'towel-rail', at: [-4.4, 1.3, 0.62], yaw: NORTH, w: 0.7 },
  { kind: 'bath-mat', at: [-5.6, 2.3], w: 0.9, d: 0.5 },
  { kind: 'plant', at: [-3.3, 0.95], h: 0.9, color: '#5f8a8f' },
];

export default {
  id: 'home-yali',
  name: { tr: 'Kanlıca’daki yalı', en: 'The waterside mansion in Kanlıca' },
  size: { x: 14.6, y: 4.1, z: 8.2 },
  spawn: { position: [0.1, 0.02, 2.75], yaw: 0 },
  view: { scene: 'strait', height: 3.2, headingDeg: 292 },
  door: { at: [41.10308, 29.06693], headingDeg: 139 },
  price: { buy: 950_000 },
  stock: { 'fish-raw': 2, 'borek-tray': 1, 'karniyarik-raw': 1, 'rice-pudding-raw': 1, 'white-cheese': 1, olives: 1, ayran: 2 },
  waterLight: { x: 0.25, y: H - 0.05, z: -2.1, w: 6.2, d: 3.7 },
  plan,
  furniture,
  cabinet: '#dcd3bd',

  build(b) {
    // Painted ceiling: gilt frames within frames around the rose.
    b.mat('gold');
    for (const k of [1, 0.55]) for (const s of [-1, 1]) b.box(5.7 * k, 0.03, 0.05, { x: 0.25, y: H - 0.03, z: -0.2 + s * 3.4 * k, bevel: 0.008 }).box(0.05, 0.03, 6.8 * k, { x: 0.25 + s * 2.85 * k, y: H - 0.03, z: -0.2, bevel: 0.008 });
    // Marble round the bath with a brass-tapped kurna.
    for (const [x, z, w, ry] of [[W, 2.05, 3.1, WEST], [-4.95, S, 4.1, SOUTH], [-4.95, 0.62, 4.1, NORTH]] as const) b.at({ x, z, ry }, (c) => c.mat('marble', '#e6e3da').box(w, 2, 0.02, { z: -0.01 }).mat('iznik').box(w, 0.2, 0.024, { y: 2, z: -0.012 }));
    b.at(W + 0.35, 0, 2.75, (c) => {
      c.mat('marble', '#efece4').lathe([[0.16, 0], [0.18, 0.1], [0.14, 0.3], [0.3, 0.52], [0.31, 0.58], [0.26, 0.58], [0.2, 0.44], [0, 0.4]], { segments: 10 }).collideCylinder(0.3, 0.58);
      c.mat('brass').tube([[-0.34, 0.85, 0], [-0.2, 0.86, 0], [-0.17, 0.8, 0]], 0.016).sphere(0.028, { x: -0.25, y: 0.87, segments: 8 });
      c.mat('metal-plate', '#b8703a').lathe([[0.05, 0.6], [0.11, 0.62], [0.12, 0.66], [0.115, 0.66], [0, 0.615]], { x: 0.05, segments: 20 });
    });
    b.at({ x: E, z: 1.95, ry: EAST }, (c) => c.mat('iznik').box(3.2, 0.56, 0.014, { y: 0.92, z: -0.007 }));
    // Chandelier arms round the salon lamp.
    b.at(0.25, H - 0.75, -0.2, (c) => c.ring(8, 0.42, (k) => {
      k.mat('brass').tube([[0, 0.02, 0.4], [0, -0.1, 0.2], [0, 0, 0], [0, 0.06, 0]], 0.009, { segments: 6 }).lathe([[0.012, 0.06], [0.035, 0.075], [0.036, 0.08]], { segments: 10 }).mat('lamp', '#ffd9a0').sphere(0.022, { y: 0.115, segments: 8, squash: 1.5 }).mat('glass', '#e8f0f0').box(0.012, 0.06, 0.012, { y: -0.08, taper: 0.2, ry: PI / 4 });
    }));

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 0.1, 0, S - 0.02);
    f('fridge', E - 0.02, 0, 0.12, EAST);
    f('cooker', E - 0.03, 0, 1.49, EAST);
    f('sink', E - 0.02, 0, 2.29, EAST);
    f('bin', 6.0, 0, S - 0.05);
    f('table', 5.0, 0.762, -2.1);
    f('seat.1', 4.55, 0.48, -2.85, PI);
    f('seat.2', 5.45, 0.48, -2.85, PI);
    f('seat.3', 4.55, 0.48, -1.35);
    f('seat.4', 5.45, 0.48, -1.35);
    f('seat.sofa1', -0.3, 0.5, 0.2);
    f('seat.sofa2', 0.8, 0.5, 0.2);
    f('seat.arm1', -1.8, 0.5, -2.05, WEST + 0.3);
    f('seat.arm2', 2.3, 0.5, -2.05, EAST - 0.3);
    f('cat', 1.05, 0.5, 0.25, 0.4);
    f('television', -5.0, 0, 0.36);
    f('radio', 2.8, 0.863, S - 0.05);
    f('bed', W + 0.05, 0.52, -1.75, WEST);
    f('wardrobe', -3.0, 0, -1.7, EAST);
    f('mirror', 2.5, 0, S - 0.02);
    f('shower', W + 0.02, 0, 1.55, WEST);
    f('basin', -5.3, 0, S - 0.02);
    f('toilet', -4.2, 0, S - 0.02);

    f('lamp-ceiling.salon', 0.25, H - 0.05, -0.2);
    f('lamp-floor.salon', -2.5, 0, 0.3, WEST);
    f('lamp-table.salon', 2.15, 0.863, S - 0.22);
    f('lamp-ceiling.kitchen', 5.0, H - 0.9, -2.1);
    f('lamp-wall.kitchen', E - 0.36, 1.8, 2.29, EAST);
    f('lamp-table.bedroom', W + 0.24, 0.553, -2.98);
    f('lamp-table.bedroom.2', W + 0.24, 0.553, -0.4);
    f('lamp-wall.bath', -5.3, 2.3, S - 0.02);
    f('switch.salon', 0.75, 1.15, S - 0.02);
    f('switch.kitchen', 3.42, 1.15, 0.45, WEST);
    f('switch.bedroom', -3.05, 1.15, -1.1 + 0.05, EAST);
    f('switch.bath', -2.88, 1.15, 1.75, WEST);
    f('daylight.salon', 0.25, 1.9, N + 0.8);
    f('daylight.kitchen', 5.1, 1.9, N + 0.8);
    f('daylight.bedroom', -5, 1.9, N + 0.8);
  },
  interactables: () => [],
} satisfies InteriorDef;
