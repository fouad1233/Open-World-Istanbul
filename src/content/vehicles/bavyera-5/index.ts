import type { ModelBuilderApi, Vec2 } from '@contracts';
import { carBody, carDef, chinLip, exhausts, saloonShape, skin, tailSpoiler, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const FRONT = -2.53;
/** Long bonnet, cabin pushed back, one sharp line through both door handles and a tail that ends in a lip. */
const shape = saloonShape({ length: 5.06, width: 1.9, height: 1.5, wheelbase: 2.995, frontOverhang: 0.86, clearance: 0.145, wheel: { radius: 0.348, width: 0.245 } }, {
  rearWheel: { radius: 0.352, width: 0.275 }, tuck: 0.01, archGap: 0.026, flare: [0.028, 0.034], crown: 0.7, noseBow: 0.17, noseCorner: 0.3, tailBow: 0.15, tailCorner: 0.26,
  spine: [[FRONT, 0.765], [-2.3, 0.85], [-1.67, 0.945], [-1.08, 1.0], [1.3, 1.07], [2.1, 1.075], [2.53, 1.05]],
  belt: [[FRONT, 0.735], [-2.3, 0.825], [-1.67, 0.905], [-0.5, 0.955], [0.5, 0.985], [1.325, 1.01], [2.1, 1.005], [2.53, 0.98]],
  waist: [[FRONT, 0.855], [-1.67, 0.92], [-0.3, 0.925], [0.6, 0.935], [1.325, 0.93], [2.53, 0.84]],
  flank: [[0, 0.085], [0.09, 0.04], [0.2, 0.012, 'corner'], [0.42, 0.03], [0.74, 0.012], [0.8, 0, 'corner'], [0.9, 0.032], [1, 0.07]],
  tail: [[0.2, 0.12], [0.32, 0.03], [0.5, 0], [0.6, 0.01, 'corner'], [0.66, 0.04, 'corner'], [0.84, 0.05], [0.95, 0.03, 'corner'], [1.05, 0.01]],
  cabin: {
    cowl: -1.1, header: -0.34, roofEnd: 1.12, heel: 1.82, roof: [[-0.42, 1.4], [-0.05, 1.475], [0.3, 1.5], [0.8, 1.455], [1.14, 1.365]],
    roofWidth: [[-0.42, 0.575], [0.3, 0.6], [1.12, 0.54]], screenBow: [0.32, 0.14], heelBow: [0.22, 0.12],
  },
});

const { wall, roof, deck } = carBody(shape), usual = wall.coarse;
/** Close by the skins get a wider grid than the kit's own: the triangles go into face and cabin. Other values tear small holes into lamps and panes. */
function grid(near: boolean): void {
  wall.coarse = roof.coarse = near ? 2.42 : usual;
  deck.coarse = near ? 1.4 : usual;
}

/** The window line turns forward at the foot of the last pillar. */
function kink(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const g = p.car.glass, v = (f: number): number => g.vEdge * f, u = (z: number): number => g.side(z, 0)[0];
  const patch: Vec2[] = [[u(1.6), v(0.03)], [u(1.6), v(0.46)], [u(1.42), v(0.46)], [u(1.2), v(0.03)]];
  b.mirrorX((c) => skin(c.mat('paint').ao(1), g, patch, { offset: 0.007 }));
}

/** Two hooks of light in each headlamp: the look at night and in every rear-view mirror. */
function hooks(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { wall } = p.car, w = 0.016;
  b.mirrorX((c) => {
    c.mat('headlight', '#f4f7ff').ao(1);
    for (const a of [0.55, 0.77]) {
      const y = 0.655 + (a - 0.55) * 0.09, h = 0.085, l = 0.13;
      skin(c, wall, [[a, y], [a + l, y + 0.008], [a + l, y + w + 0.008], [a, y + w]].map(([q, r]) => wall.nose(q!, r!)), { offset: 0.003 });
      skin(c, wall, [[a + l, y + 0.008], [a + l + w, y + 0.008], [a + l + w, y + h], [a + l, y + h]].map(([q, r]) => wall.nose(q!, r!)), { offset: 0.003 });
    }
  });
}

const spec: CarSpec = {
  shape,
  panels: { glassEnd: [1.52, 1.12], pillars: [0.085, 0.17], trim: '#26272b', bootSill: 0.68, bootWidth: 0.64 },
  wheels: { rim: 'twin', rimSize: 0.745, color: '#3b3e43', lip: 'chrome', calliper: '#1b4fa3' },
  head: [{ shape: [[0.46, 0.665], [0.475, 0.735], [0.76, 0.78], [1.08, 0.815], [1.13, 0.785], [0.98, 0.69], [0.72, 0.635]], round: [0.02, 0.02, 0, 0.03, 0.02, 0.03, 0.02], look: 'projector', count: 2, strip: 'none', indicator: 0.1 }],
  // Flat angle lamps: a long blade with a foot at the outer end.
  tail: [{ shape: [[0.37, 0.87], [0.38, 0.93], [0.74, 0.945], [1.1, 0.95], [1.15, 0.92], [1.02, 0.79], [0.88, 0.785], [0.84, 0.85]], round: [0.01, 0.01, 0, 0.02, 0.02, 0.02, 0.015, 0.02], look: 'slats', count: 2, indicator: 0.16, reverse: 0.14 }],
  grilles: [
    // Two upright openings side by side.
    { shape: [[0.022, 0.51], [0.03, 0.705], [0.07, 0.735], [0.35, 0.73], [0.375, 0.69], [0.31, 0.5], [0.06, 0.49]], round: [0.02, 0.02, 0.025, 0.03, 0.035, 0.05, 0.02], look: 'vertical', count: 7, bar: 'black', frame: 'chrome', frameWidth: 0.015, depth: 0.07 },
    { shape: [[0, 0.21], [0.46, 0.21], [0.52, 0.34], [0.4, 0.42], [0, 0.42]], round: [0, 0.03, 0.03, 0.03, 0], look: 'mesh', count: 8 },
    { shape: [[0.62, 0.24], [0.66, 0.41], [0.86, 0.5], [0.94, 0.49], [0.88, 0.25]], round: 0.03, look: 'slats', count: 2 },
    { shape: [[0, 0.24], [0.76, 0.24], [0.88, 0.45], [0.7, 0.43], [0.62, 0.38], [0, 0.38]], round: 0.02, look: 'closed', end: 'tail' },
  ],
  seams: { front: [[1.08, 0.74]], rear: [[1.09, 0.8]] },
  badge: { shape: 'diamond', front: 0.775, rear: 0.985, size: 0.036, color: '#1c3f77' },
  plates: { front: 0.4, rear: 0.73, rearOnBoot: true },
  handle: 'flush', exhaust: null,
  cabin: { kind: 'sport', look: { dash: '#17181b', seat: '#20242c', seatMaterial: 'leather', strip: 'carbon', lining: '#3a3b3f', wheelStyle: 'three' } },
  extra: (b, p) => {
    kink(b, p);
    hooks(b, p);
    chinLip(b, p, 'black', 0.03, 0.03);
    // The bumper turns forward towards its corners, and the pipes with it.
    b.at({ z: -0.085 }, (c) => exhausts(c, p, { x: 0.56, y: 0.285 }, 'pair', 0.048));
  },
  bootExtra: (b, p) => tailSpoiler(b, p, 'boot', 1.36, 0.11, 0.022, 'black'),
};

const def = carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'i6', horn: 'car' },
  physics: { mass: 1840, power: 265, topSpeedKmh: 250, gears: [5.25, 3.36, 2.17, 1.72, 1.32, 1, 0.82, 0.64], redlineRpm: 6800, grip: 1.1, drift: 0.3, suspension: { hz: 1.45, damping: 0.45, travel: 0.15 } },
});
const { build } = def;
def.build = (b, opts) => {
  grid(opts.lod === 0);
  build(b, opts);
};
export default def;
