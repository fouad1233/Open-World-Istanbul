import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carDef, chinLip, diffuser, skin, supercarShape, type CarSpec } from '@kit/vehicle/index.ts';
import { buttresses } from './buttress.ts';
import manifest from './vehicle.json' with { type: 'json' };

const bump = (x: number, at: number, width: number): number => Math.exp(-(((x - at) / width) ** 2));

const shape = supercarShape({ length: 4.565, width: 1.958, height: 1.187, wheelbase: 2.6, frontOverhang: 1.09, wheel: { radius: 0.34, width: 0.25 } }, {
  rearWheel: { radius: 0.361, width: 0.31 }, tuck: 0.028,
  spine: [[-2.283, 0.43], [-2.03, 0.53], [-1.19, 0.685], [-0.82, 0.75], [0.8, 0.85], [1.4, 0.865], [2, 0.875], [2.283, 0.87]],
  belt: [[-2.283, 0.45], [-1.95, 0.6], [-1.22, 0.8], [-0.6, 0.745], [0.15, 0.745], [0.8, 0.85], [1.38, 0.935], [1.9, 0.91], [2.283, 0.87]],
  waist: [[-2.283, 0.83], [-1.19, 0.945], [-0.45, 0.9], [0.25, 0.905], [0.95, 0.965], [1.4, 0.979], [2.283, 0.9]],
  // Front wings stand clear above the wheels.
  deckSculpt: (x, z) => 0.04 * bump(x, 0.72, 0.18) * bump(z, -1.19, 0.42),
  // The haunch swells over the door like a thigh; the door itself is drawn in.
  flankSculpt: (z, y) => 0.028 * bump(z, 1.0, 0.42) * bump(y, 0.76, 0.14) - 0.035 * bump(z, 0.15, 0.5) * bump(y, 0.5, 0.12),
  cabin: {
    cowl: -0.95, header: -0.06, roofEnd: 0.56, heel: 0.8, roof: [[-0.14, 1.125], [0.18, 1.187], [0.58, 1.135]], roofWidth: [[-0.14, 0.5], [0.2, 0.515], [0.56, 0.475]],
    screenBow: [0.5, 0.22], heelBow: [0.05, 0.04], heelCorner: [0.12, 0.1],
  },
});

/** Glass over the engine, set into the lid between the fins. */
function engineWindow(b: ModelBuilderApi, deck: Parameters<typeof skin>[1]): void {
  const pane: Vec2[] = [[0, 0.95], [0.4, 0.95], [0.43, 1.2], [0.36, 1.72], [0, 1.76]];
  b.mirrorX((c) => {
    c.mat('black').ao(1);
    skin(c, deck, pane.map(([x, z], i): Vec2 => [x > 0 ? x + 0.03 : 0, z + (i < 2 ? -0.025 : 0.03)]), { offset: 0.002, step: 0.2 });
    c.mat('window', '#1a2025');
    skin(c, deck, pane, { offset: 0.006, step: 0.2 });
    c.mat('black');
    for (let i = 0; i < 4; i++) skin(c, deck, [[0, 1.3 + i * 0.1], [0.3, 1.27 + i * 0.1], [0.3, 1.3 + i * 0.1], [0, 1.335 + i * 0.1]], { offset: 0.012, step: 0.3 });
  });
}

const spec: CarSpec = {
  shape,
  doors: 1,
  engine: 'rear',
  panels: { rear: 'engine', bonnetWidth: 0.6, bootWidth: 0.52, bootSill: 0.845, frameless: true, pillar: 'black', frame: 'black', cladding: ['carbon', 0.12], trim: '#1c1d20', glassEnd: [0.5, 0.2], pillars: [0.05, 0.14] },
  wheels: { rim: 'split', rimSize: 0.78, color: '#8d9298', calliper: '#e8c21a' },
  head: [{ shape: [[0.5, 0.52], [0.62, 0.575], [0.96, 0.685], [1.2, 0.755], [1.17, 0.7], [0.98, 0.6], [0.78, 0.535]], round: 0.02, look: 'projector', count: 2, strip: 'top', depth: 0.05 }],
  tail: [{ shape: [[0.42, 0.725], [0.4, 0.8], [0.86, 0.812], [0.96, 0.75], [0.86, 0.722]], round: 0.016, look: 'bar', strip: 'frame', indicator: 0.22, depth: 0.03 }],
  grilles: [
    { shape: [[0, 0.17], [0.5, 0.17], [0.55, 0.285], [0.42, 0.315], [0, 0.315]], look: 'mesh', count: 11, depth: 0.08 },
    { shape: [[0.62, 0.18], [0.66, 0.33], [0.94, 0.42], [1.02, 0.36], [0.9, 0.2]], look: 'open', depth: 0.08 },
    { shape: [[0, 0.57], [0.8, 0.57], [0.88, 0.7], [0.37, 0.7], [0.34, 0.79], [0, 0.79]], look: 'mesh', count: 16, end: 'tail', depth: 0.06 },
    { shape: [[0, 0.24], [0.62, 0.24], [0.8, 0.42], [0, 0.42]], look: 'closed', end: 'tail' },
  ],
  scoops: [{ outline: [[0.69, 0.5], [0.7, 0.745], [0.78, 0.83], [1.02, 0.855], [0.99, 0.775], [0.9, 0.66], [0.86, 0.5]], depth: 0.13, edge: 'paint' }],
  badge: { shape: 'shield', front: 0.43, size: 0.036, color: '#e8c21a' },
  mirror: 'sport', handle: 'none', aerial: null, wipers: 1,
  plates: { front: 0.285, rear: 0.49 },
  exhaust: { x: 0, y: 0.68, style: 'single', r: 0.075 },
  cabin: { rows: 1, kind: 'sport', look: { dash: '#1a1b1e', seat: '#8f2a1c', seatMaterial: 'leather', wheelStyle: 'race', strip: 'carbon', lining: '#242528', handbrake: false } },
  extra: (b, p) => {
    buttresses(b, p, 0.3, 1.78);
    chinLip(b, p, 'carbon', 0.012, 0.02);
    diffuser(b, p, 1.2, 6);
    if (!b.detail) engineWindow(b, p.car.deck);
  },
  bootExtra: (b, p) => {
    if (b.detail) engineWindow(b, p.car.deck);
  },
};

export default carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'v6', horn: 'car' },
  physics: { mass: 1600, power: 560, topSpeedKmh: 330, redlineRpm: 8500, gears: [3.4, 2.3, 1.72, 1.36, 1.11, 0.92, 0.77, 0.65], drift: 0.32, downforce: 1000 },
});
