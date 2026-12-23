import type { Vec2 } from '@contracts';
import { carBody, carDef, chinLip, diffuser, skin, supercarShape, tailSpoiler, type CarSpec } from '@kit/vehicle/index.ts';
import { slantedDoors } from './hinge.ts';
import { blackVisor } from './visor.ts';
import manifest from './vehicle.json' with { type: 'json' };

const bump = (x: number, at: number, width: number): number => Math.exp(-(((x - at) / width) ** 2));

/** Long, calm wedge with a black glasshouse: nothing to breathe for an engine, all of it for the air. */
const shape = supercarShape({ length: 4.75, width: 1.986, height: 1.208, wheelbase: 2.745, frontOverhang: 0.99, wheel: { radius: 0.35, width: 0.27 } }, {
  rearWheel: { radius: 0.366, width: 0.33 }, tuck: 0.028,
  spine: [[-2.375, 0.44], [-2.1, 0.545], [-1.385, 0.7], [-1.03, 0.76], [0.9, 0.87], [1.36, 0.885], [2.0, 0.905], [2.375, 0.91]],
  belt: [[-2.375, 0.45], [-2.05, 0.62], [-1.4, 0.8], [-0.7, 0.735], [0.1, 0.735], [0.8, 0.86], [1.36, 0.95], [1.95, 0.94], [2.375, 0.91]],
  waist: [[-2.375, 0.84], [-1.385, 0.965], [-0.5, 0.925], [0.2, 0.93], [0.85, 0.975], [1.36, 0.993], [2.375, 0.93]],
  flank: [[0, 0.09], [0.12, 0.03, 'corner'], [0.4, 0.05], [0.7, 0.01, 'corner'], [0.86, 0.035], [1, 0.09]],
  tail: [[0.22, 0.26], [0.38, 0.16], [0.58, 0.1], [0.78, 0.04], [0.91, 0]],
  noseBow: 0.4, noseCorner: 0.4, tailBow: 0.13, tailCorner: 0.24, shoulder: [0.08, 0.05, 0.025], crown: 0.3,
  deckSculpt: (x, z) => 0.04 * bump(x, 0.72, 0.18) * bump(z, -1.385, 0.42),
  cabin: {
    cowl: -1.18, header: -0.16, roofEnd: 0.46, heel: 1.5, roof: [[-0.24, 1.135], [0.1, 1.208], [0.48, 1.175]], roofWidth: [[-0.24, 0.5], [0.1, 0.51], [0.46, 0.43]],
    screenBow: [0.46, 0.2], screenCorner: [0.26, 0.18], heelBow: [0.12, 0.06], heelCorner: [0.24, 0.14], bulge: [0.04, 0.05, 0.03],
  },
});

const spec: CarSpec = {
  shape,
  doors: 1,
  engine: 'rear',
  panels: { rear: 'engine', bonnetWidth: 0.6, bootWidth: 0.62, bootSill: 0.89, frameless: true, frame: 'black', pillar: 'black', roof: 'black', cladding: ['carbon', 0.12], trim: '#1a1b1e', glassEnd: [0.9, 0.46], pillars: [0.05, 0.14] },
  wheels: { rim: 'twin', rimSize: 0.79, color: '#7d838a', calliper: '#0e8a7c' },
  head: [{ shape: [[0.5, 0.515], [0.5, 0.562], [0.9, 0.672], [1.2, 0.755], [1.2, 0.71], [0.94, 0.615]], round: 0.02, look: 'led', strip: 'frame', depth: 0.04 }],
  tail: [{ shape: [[0, 0.825], [0, 0.852], [0.86, 0.855], [1.08, 0.83], [1.14, 0.75], [1.09, 0.745], [1.03, 0.805], [0.84, 0.828]], round: 0, look: 'bar', indicator: 0.12, depth: 0.018 }],
  grilles: [
    { shape: [[0, 0.17], [0.56, 0.17], [0.5, 0.25], [0, 0.25]], look: 'slats', count: 2, depth: 0.06 },
    { shape: [[0.64, 0.18], [0.7, 0.36], [0.96, 0.46], [1.06, 0.4], [0.96, 0.2]], round: 0.03, look: 'slats', count: 4, depth: 0.08 },
    { shape: [[0, 0.5], [0.76, 0.5], [0.94, 0.63], [0.96, 0.73], [0, 0.77]], round: 0.02, look: 'cells', count: 18, end: 'tail', depth: 0.07 },
    { shape: [[0, 0.24], [0.7, 0.24], [0.86, 0.45], [0, 0.45]], look: 'closed', end: 'tail' },
  ],
  // The necktie: knot in the middle, both ends wide.
  scoops: [{ outline: [[0.52, 0.27], [0.545, 0.46], [0.62, 0.56], [0.53, 0.76], [0.84, 0.83], [0.76, 0.58], [0.84, 0.48], [0.87, 0.28]], depth: 0.09, edge: 'black' }],
  badge: { shape: 'bars', front: 0.4, size: 0.03 },
  mirror: 'sport', handle: 'none', aerial: null, wipers: 1,
  plates: { front: 0.32, rear: 0.62 },
  exhaust: null,
  cabin: { rows: 1, kind: 'sport', look: { dash: '#1a1c1f', seat: '#d9d4c8', seatMaterial: 'leather', wheelStyle: 'race', strip: 'carbon', lining: '#1d1e21', handbrake: false } },
  extra: (b, p) => {
    chinLip(b, p, 'carbon', 0.014, 0.025);
    diffuser(b, p, 1.45, 6);
  },
  bonnetExtra: (b, p) => {
    // Air that came in below leaves through two slots in the lid.
    const slot: Vec2[] = [[0.12, -1.72], [0.46, -1.63], [0.5, -1.42], [0.44, -1.38], [0.38, -1.52], [0.12, -1.6]];
    b.mirrorX((c) => skin(c.mat('black').ao(0.7), p.car.deck, slot, { offset: 0.0025, step: 0.16 }));
  },
  bootExtra: (b, p) => tailSpoiler(b, p, 'boot', 1.68, 0.24, 0.05, 'carbon'),
};

const def = carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'electric', horn: 'car' },
  physics: { mass: 2150, power: 1400, topSpeedKmh: 412, gears: [1], redlineRpm: 17000, grip: 1.45, drift: 0.18, downforce: 1400, centreOfMass: [0, 0.36, 0.02] },
});
const { build } = def;
def.build = (b, o) => slantedDoors(b, [-0.62, 0.64, 0.45], [-0.02, 0.1, 0.02], () => blackVisor(b, carBody(shape), () => build(b, o)));

export default def;
