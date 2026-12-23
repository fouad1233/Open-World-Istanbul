import type { InteriorDef } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.5, W = -6.8, E = 6.8, N = -5.4, S = 5;
const OLD = '#bdb8aa', GREEN = '#54726b';
const BAYS = [-4.8, -1.6, 1.6, 4.8];

/** Vaulted ground floor of an old print shop: four bays, a workbench, a tea corner. */
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'concrete', tint: '#8f8d86', h: H, ceiling: { mat: 'plaster', tint: '#cfcabd', beams: 0 } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: OLD, trim: null, dado: { h: 1.2, mat: 'metal-painted', tint: GREEN }, openings: [{ x: 3.4, y: 2.25, w: 2.2, h: 0.8, frame: '#3c4448' }, { x: 6.8, y: 2.25, w: 2.2, h: 0.8, frame: '#3c4448' }, { x: 10.2, y: 2.25, w: 2.2, h: 0.8, frame: '#3c4448' }] },
    { from: [W, N], to: [W, S], h: H, mat: 'brick', tint: '#a8765c', trim: null },
    { from: [W, S], to: [E, S], h: H, tint: OLD, trim: null, dado: { h: 1.2, mat: 'metal-painted', tint: GREEN } },
    { from: [E, S], to: [E, N], h: H, mat: 'brick', tint: '#a8765c', trim: null },
  ],
};

const furniture: Furnishing[] = [
  ...BAYS.map((x): Furnishing => ({ kind: 'bay', at: [x, -2.4] })),
  { kind: 'gate', at: [3.6, S - 0.02], yaw: SOUTH, w: 4.4, h: 2.8 },
  { kind: 'workbench', at: [W + 0.03, 2.3], yaw: WEST, w: 2.6 },
  { kind: 'tool-wall', at: [W + 0.02, 1.2, 2.3], yaw: WEST, w: 2.6 },
  { kind: 'rack', at: [-4.6, S - 0.02], yaw: SOUTH, w: 2.2, h: 2.3 },
  { kind: 'tyres', at: [-6.35, 4.5], h: 5 },
  { kind: 'tyres', at: [-6.35, 0.35], h: 3 },
  { kind: 'tyres', at: [6.3, 1.0], h: 4 },
  { kind: 'rack', at: [E - 0.02, 3.2], yaw: EAST, w: 1.9 },
  { kind: 'sofa', at: [-2.2, S - 0.02], yaw: SOUTH, w: 1.6, color: '#6e4a35', color2: '#8f8b7a' },
  { kind: 'coffee-table', at: [-2.2, 3.35], w: 0.8, d: 0.45 },
  { kind: 'clock', at: [-2.2, 2.0, S - 0.02], yaw: SOUTH, w: 0.4 },
  ...BAYS.map((x): Furnishing => ({ kind: 'tube-light', at: [x, 3.05, -1.6], yaw: PI / 2, w: 2 })),
  { kind: 'tube-light', at: [-4.4, 3.05, 2.6], w: 2 },
];

export default {
  id: 'garage',
  name: { tr: 'Tophane’deki garaj', en: 'The garage in Tophane' },
  size: { x: 14.2, y: 3.8, z: 11 },
  spawn: { position: [-0.35, 0.02, 3.9], yaw: 0.3 },
  view: { scene: 'street', height: 1.6, headingDeg: 20 },
  door: { at: [41.0279, 28.9822], headingDeg: 200 },
  price: { buy: 60_000 },
  bays: BAYS.map((x) => ({ position: [x, 0, -2.4], yaw: 0 })),
  plan,
  furniture,

  build(b) {
    // Steel columns and trusses, pipes along the wall, a drain across the floor.
    for (const x of [-3.2, 0, 3.2]) {
      b.mat('metal-painted', '#d9b13b').box(0.24, 1.1, 0.24, { x, z: 0.85 }).mat('metal-painted', GREEN).box(0.2, H, 0.2, { x, z: 0.85 }).collideBox(0.24, H, 0.24, { x, z: 0.85 });
      b.box(0.16, 0.26, S - N, { x, y: H - 0.26, z: (N + S) / 2 });
    }
    b.mat('metal-painted', GREEN).box(E - W, 0.24, 0.16, { y: H - 0.5, z: 0.85 });
    b.mat('metal-plate', '#9aa0a2').at({ x: W + 0.2, y: 2.9, z: N, rx: PI / 2 }, (c) => c.cylinder(0.07, S - N, { segments: 12 })).at({ x: W + 0.2, y: 2.68, z: N, rx: PI / 2 }, (c) => c.cylinder(0.035, S - N, { segments: 10 }));
    b.mat('iron-black').box(E - W - 0.4, 0.012, 0.16, { z: 1.4 });
    for (let x = W + 0.3; x < E - 0.3; x += 0.12) b.mat('steel').box(0.05, 0.016, 0.16, { x, z: 1.4 });
    // Numbers of the bays on the wall.
    BAYS.forEach((x, i) => b.at({ x, y: 1.45, z: N + 0.015, ry: NORTH }, (c) => c.mat('white').text(String(i + 1), 0.55)));
    // Fire extinguisher.
    b.at(0.75, 0.9, S - 0.12, (c) => c.mat('metal-painted', '#b8231d').cylinder(0.075, 0.42, { segments: 18, top: 0.07 }).sphere(0.07, { y: 0.42, segments: 14, squash: 0.6 }).mat('black').tube([[0, 0.48, 0], [0.09, 0.44, 0], [0.1, 0.1, 0]], 0.01).box(0.05, 0.04, 0.09, { y: 0.45 }));
    // Trolley jack in the middle aisle.
    b.at({ x: -3.9, z: 1.75, ry: 0.4 }, (c) => c.mat('metal-painted', '#c43a2e').box(0.24, 0.09, 0.62, { y: 0.05, bevel: 0.01 }).mat('steel').cylinder(0.06, 0.05, { y: 0.14, z: -0.24, segments: 14 }).tube([[0, 0.12, 0.3], [0, 0.85, 0.72]], 0.014).mat('rubber').at({ x: -0.14, y: 0.05, z: -0.25, rz: PI / 2 }, (k) => k.cylinder(0.05, 0.04, { y: -0.02, segments: 12 })).at({ x: 0.14, y: 0.05, z: -0.25, rz: PI / 2 }, (k) => k.cylinder(0.05, 0.04, { y: -0.02, segments: 12 })));

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', -0.35, 0, S - 0.02);
    f('garage', W + 0.65, 0, 2.3, WEST);
    f('radio', W + 0.12, 0.9, 1.25, WEST);
    f('seat.sofa', -2.2, 0.5, 4.4);
    f('cat', -2.65, 0.5, 4.4, 0.6);
    for (const [i, x] of BAYS.entries()) if (i % 2 === 0) f(`lamp-bare.hall.${i}`, x + 1.6, 2.95, -1.6);
    f('lamp-bare.bench', -4.4, 2.95, 2.6);
    f('lamp-table.bench', W + 0.3, 0.9, 3.4, WEST);
    f('switch.hall', 0.28, 1.15, S - 0.02);
    f('switch.bench', -3.3, 1.15, S - 0.02);
    f('daylight.hall', 0, 2.5, N + 0.8);
  },
  interactables: () => [],
} satisfies InteriorDef;
