import type { ModelBuilderApi, Vec2 } from '@contracts';
import { bead, carDef, chinLip, diffuser, skin, tailSpoiler, supercarShape, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import { slantedDoors } from './hinge.ts';
import manifest from './vehicle.json' with { type: 'json' };

const bump = (x: number, at: number, width: number): number => Math.exp(-(((x - at) / width) ** 2));

/** One straight line from the nose over the windscreen to the roof: that wedge is the car. */
const shape = supercarShape({ length: 4.947, width: 2.033, height: 1.16, wheelbase: 2.779, frontOverhang: 1.1, wheel: { radius: 0.347, width: 0.27 }, clearance: 0.11 }, {
  rearWheel: { radius: 0.37, width: 0.35 }, tuck: 0.028,
  spine: [[-2.474, 0.36], [-2.2, 0.445], [-1.37, 0.68], [-0.95, 0.785], [0.8, 0.9], [1.4, 0.905], [2.1, 0.9], [2.474, 0.885]],
  belt: [[-2.474, 0.38], [-2.1, 0.55], [-1.37, 0.79], [-0.7, 0.74], [0.2, 0.79], [0.75, 0.93], [1.4, 0.965], [2.1, 0.935], [2.474, 0.89]],
  waist: [[-2.474, 0.82], [-1.37, 0.985], [-0.55, 0.93], [0.25, 0.93], [0.8, 1.0], [1.41, 1.0165], [2.474, 0.95]],
  flank: [[0, 0.09], [0.1, 0.02, 'corner'], [0.36, 0.055], [0.72, 0.012, 'corner'], [0.9, 0.065], [1, 0.11]],
  nose: [[0.11, 0.06], [0.17, 0], [0.27, 0.03], [0.36, 0.09]],
  tail: [[0.2, 0.26], [0.36, 0.14, 'corner'], [0.6, 0.09], [0.76, 0.02, 'corner'], [0.885, 0]],
  noseBow: 0.52, noseCorner: 0.3, tailBow: 0.1, tailCorner: 0.16, shoulder: [0.05, 0.03, 0.02], crown: 0.3,
  // Two folds run up the bonnet.
  deckSculpt: (x, z) => 0.016 * bump(x, 0.4, 0.09) * bump(z, -1.5, 0.55) + 0.055 * bump(x, 0.7, 0.18) * bump(z, -1.37, 0.42),
  cabin: {
    cowl: -1.12, header: -0.02, roofEnd: 0.46, heel: 1.28, roof: [[-0.1, 1.095], [0.2, 1.16], [0.48, 1.135]], roofWidth: [[-0.1, 0.5], [0.2, 0.505], [0.46, 0.43]],
    screenBow: [0.42, 0.14], screenCorner: [0.16, 0.1], heelBow: [0.05, 0.04], bulge: [0.02, 0.02, 0.01], shoulder: [0.05, 0.05, 0.04],
  },
});

const STRIP: Vec2[] = [[-0.012, 0.001], [-0.009, 0.009], [0.009, 0.009], [0.012, 0.001]];

/** Y-shaped lights: three arms that meet in `mid`, drawn on the wall of nose or tail. */
function wye(b: ModelBuilderApi, p: Panels, end: 'nose' | 'tail', material: string, mid: Vec2, tips: readonly Vec2[]): void {
  const { wall } = p.car, on = ([a, y]: Vec2): Vec2 => (end === 'nose' ? wall.nose(a, y) : wall.tail(a, y));
  b.mirrorX((c) => {
    for (const [mat, grow, lift] of [['black', 1.9, 0], [material, 1, 0.003]] as const) {
      c.mat(mat, mat === 'headlight' ? '#f2f6ff' : undefined).ao(1);
      for (const tip of tips) {
        const half: Vec2 = [(mid[0] + tip[0]) / 2, (mid[1] + tip[1]) / 2];
        bead(c, wall, [on(mid), on(half), on(tip)], STRIP.map(([x, y]): Vec2 => [x * grow, y]), { closed: false, offset: lift });
      }
    }
  });
}

/** Twelve cylinders under the glass: two banks with bright heads and an inlet trumpet row. */
function engine(b: ModelBuilderApi): void {
  b.at({ y: 0.56, z: 0.86, rx: 0.12 }, (c) => {
    c.mat('iron-black').ao(0.7).box(0.66, 0.16, 0.66, { bevel: 0.02 });
    c.mirrorX((d) => d.at({ x: 0.19, y: 0.14, rz: -0.5 }, (e) => {
      e.mat('metal-painted', '#b8860b').ao(0.9).box(0.17, 0.09, 0.62, { bevel: 0.02 });
      e.mat('metal-painted', '#2b2d30').box(0.07, 0.022, 0.54, { y: 0.09, bevel: 0.006 });
    }));
    c.mat('steel').box(0.12, 0.13, 0.6, { y: 0.15, bevel: 0.03 });
  });
  // Cross brace over the engine.
  b.mirrorX((c) => c.mat('carbon').tube([[0.52, 0.86, 0.72], [0.03, 0.84, 1.18]], 0.018, { segments: 6 }));
}

/** Dark hexagon in the lid with body-coloured slats like arrowheads. */
function slats(b: ModelBuilderApi, p: Panels): void {
  const { deck } = p.car;
  b.mirrorX((c) => {
    skin(c.mat('black').ao(0.75), deck, [[0, 1.42], [0.36, 1.37], [0.47, 1.74], [0.33, 2.16], [0, 2.16]], { offset: 0.003, step: 0.2 });
    c.mat('paint').ao(1);
    for (let i = 0; i < 4; i++) {
      const z = 1.5 + i * 0.165, x = 0.33 + 0.07 * (1 - Math.abs(i - 1.3) / 1.7);
      skin(c, deck, [[0, z], [x, z - 0.09], [x, z - 0.02], [0, z + 0.085]], { offset: 0.016, step: 0.2 });
    }
  });
}

const spec: CarSpec = {
  shape,
  doors: 1,
  engine: 'rear',
  panels: { rear: 'engine', bonnetWidth: 0.55, bootWidth: 0.6, bootSill: 0.87, frameless: true, frame: 'black', pillar: 'black', cladding: ['carbon', 0.12], trim: '#17181a', glassEnd: [0.98, 0.4], pillars: [0.05, 0.12] },
  wheels: { rim: 'twin', rimSize: 0.79, color: '#1d1f22', calliper: '#8fd400' },
  head: [{ shape: [[0.56, 0.435], [0.62, 0.49], [0.98, 0.615], [1.24, 0.675], [1.2, 0.56], [1.0, 0.475], [0.72, 0.405]], round: 0.01, look: 'plain', depth: 0.045 }],
  tail: [{ shape: [[0.3, 0.8], [0.3, 0.825], [0.94, 0.835], [1.0, 0.8]], round: 0.006, look: 'bar', indicator: 0.2, depth: 0.02 }],
  grilles: [
    { shape: [[0.3, 0.15], [0.24, 0.23], [0.5, 0.31], [0.9, 0.39], [1.02, 0.35], [0.94, 0.17]], round: 0.01, look: 'cells', count: 12, depth: 0.07 },
    { shape: [[0, 0.45], [0.7, 0.45], [0.92, 0.6], [0.86, 0.77], [0, 0.77]], round: 0.012, look: 'cells', count: 18, end: 'tail', depth: 0.1 },
    { shape: [[0, 0.24], [0.7, 0.24], [0.86, 0.4], [0, 0.4]], look: 'closed', end: 'tail' },
  ],
  scoops: [{ outline: [[0.58, 0.35], [0.54, 0.5], [0.66, 0.8], [1.0, 0.885], [0.98, 0.8], [0.88, 0.64], [0.86, 0.35]], depth: 0.09 }],
  badge: { shape: 'diamond', front: 0.33, size: 0.03, color: '#c9a227' },
  mirror: 'sport', handle: 'none', aerial: null, wipers: 1,
  plates: { front: 0.22, rear: 0.49 },
  exhaust: { x: 0.13, y: 0.68, style: 'pair', r: 0.085 },
  cabin: { rows: 1, kind: 'sport', look: { dash: '#17181a', seat: '#1f2022', seatMaterial: 'leather', wheelStyle: 'race', strip: 'carbon', lining: '#1c1d1f', handbrake: false } },
  extra: (b, p) => {
    chinLip(b, p, 'carbon', 0.02, 0.04);
    diffuser(b, p, 1.3, 7);
    if (b.lod === 2) return;
    wye(b, p, 'nose', 'headlight', [0.94, 0.535], [[0.68, 0.45], [1.15, 0.63], [1.1, 0.545]]);
    for (const a of [0.42, 0.68]) wye(b, p, 'tail', 'taillight', [a, 0.8], [[a - 0.09, 0.85], [a + 0.09, 0.85], [a, 0.74]]);
    if (b.detail) engine(b);
  },
  bootExtra: (b, p) => {
    tailSpoiler(b, p, 'boot', 1.7, 0.2, 0.09, 'carbon');
    if (b.detail) slats(b, p);
  },
};

const def = carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'v12', horn: 'car' },
  physics: { mass: 1890, power: 700, topSpeedKmh: 350, redlineRpm: 9500, gears: [3.3, 2.25, 1.7, 1.35, 1.1, 0.92, 0.77, 0.65], grip: 1.45, drift: 0.26, downforce: 1300 },
});
const { build } = def;
def.build = (b, o) => slantedDoors(b, [-0.985, 0.17, 0], [0, 0.42, 0.06], () => build(b, o));

export default def;
