import type { ModelBuilderApi } from '@contracts';
import { bumperStrip, carDef, chinLip, coupeShape, sideStrip, skin, stripes, tailSpoiler, wallText, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** The two stripes: inner and outer edge, metres from the middle. */
const TRACK: [[number, number]] = [[0.09, 0.26]];

/** Long bonnet, short cab, fastback with a cut-off tail. */
const shape = coupeShape({ length: 3.94, width: 1.64, height: 1.28, wheelbase: 2.28, frontOverhang: 0.76, wheel: { radius: 0.3, width: 0.19 }, clearance: 0.17 }, {
  tuck: 0.02, archGap: 0.045, flare: [0.03, 0.035], noseBow: 0.13, noseCorner: 0.16, tailBow: 0.07, tailCorner: 0.14, shoulder: [0.05, 0.03, 0.03], crown: 0.55,
  spine: [[-1.97, 0.665], [-1.75, 0.71], [-1.2, 0.785], [-0.45, 0.862], [0.9, 0.93], [1.6, 0.89], [1.97, 0.865]],
  belt: [[-1.97, 0.645], [-1.21, 0.765], [-0.4, 0.815], [0.5, 0.85], [1.1, 0.885], [1.97, 0.85]],
  waist: [[-1.97, 0.72], [-1.21, 0.785], [-0.1, 0.79], [1.07, 0.79], [1.97, 0.715]],
  flank: [[0, 0.06], [0.14, 0.018, 'corner'], [0.4, 0.004], [0.62, 0, 'corner'], [0.8, 0.02], [1, 0.055]],
  nose: [[0.19, 0.16], [0.3, 0.06], [0.44, 0.01], [0.6, 0.0], [0.665, 0.02]],
  tail: [[0.24, 0.14], [0.36, 0.05], [0.5, 0.03], [0.7, 0.025], [0.865, 0]],
  cabin: {
    // Never exactly 0: PlanCurve takes a line that starts at 0 for an x coordinate and bends the rear of the roof.
    cowl: -0.56, header: 0.01, roofEnd: 0.72, heel: 1.72, roofDrop: 0.045, roofWidth: [[-0.08, 0.5], [0.3, 0.525], [0.72, 0.5]],
    roof: [[-0.08, 1.225], [0.12, 1.265], [0.35, 1.28], [0.6, 1.262], [0.75, 1.225]],
    screenBow: [0.17, 0.11], screenCorner: [0.12, 0.1], heelBow: [0.1, 0.08], heelCorner: [0.17, 0.14], bulge: [0.02, 0.02, 0.03], shoulder: [0.06, 0.05, 0.06],
  },
});

/** Three slanted vents in the broad rear pillar. */
function pillarVents(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const g = p.car.glass, v = g.vEdge;
  b.mirrorX((c) => {
    c.mat('black').ao(0.6);
    for (let i = 0; i < 3; i++) {
      const z = 0.99 + i * 0.07, lo = g.side(z, 0)[0], hi = g.side(z - 0.07, 0)[0];
      skin(c, g, [[lo, v * 0.2], [lo + 0.035, v * 0.2], [hi + 0.035, v * 0.52], [hi, v * 0.52]], { offset: 0.003, step: 0.3 });
    }
  });
}

/** The roof curves more than `stripes` allows for: finer steps, a little higher. */
function roofStripes(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const [[x0, x1]] = TRACK;
  b.mirrorX((c) => skin(c.mat('black').ao(1), p.car.roof, [[x0, 0.03], [x1, 0.045], [x1, 0.695], [x0, 0.7]], { offset: 0.005, step: 0.07 }));
}

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { rear: 'hatch', bootSill: 0.73, bootWidth: 0.57, cladding: ['black', 0.17], pillars: [0.075, 0.12], pillar: 'black', glassTrim: 'black', glassEnd: [0.93, 0.6], doorLean: -0.16, trim: '#1c1d20' },
  wheels: { rim: 'star', rimSize: 0.66, color: '#8f9498', lip: 'chrome' },
  head: [{ shape: [[0.42, 0.475], [0.42, 0.6], [0.7, 0.592], [0.7, 0.475]], round: 0.018, look: 'reflector', count: 1, bowl: 'chrome', frame: 'black', depth: 0.06 }],
  tail: [{ shape: [[0.4, 0.55], [0.4, 0.665], [0.7, 0.66], [0.7, 0.55]], round: 0.014, look: 'rings', count: 2, indicator: 0.3, frame: 'chrome' }],
  grilles: [
    { shape: [[0, 0.475], [0.39, 0.475], [0.39, 0.6], [0, 0.605]], look: 'bars', count: 5, frame: 'black', depth: 0.07, round: 0.012 },
    { shape: [[0, 0.215], [0.42, 0.215], [0.36, 0.3], [0, 0.3]], look: 'mesh', count: 12, depth: 0.05 },
    { shape: [[0, 0.52], [0.385, 0.52], [0.385, 0.695], [0, 0.695]], look: 'closed', end: 'tail' },
  ],
  badge: { shape: 'shield', front: 0.634, size: 0.024, color: '#8d1420' },
  mirror: 'sport', mirrorPaint: 'black', handle: 'flush', aerial: 'whip',
  plates: { front: 0.305, rear: 0.605 },
  exhaust: { x: 0.4, y: 0.24, style: 'pair', r: 0.03 },
  cabin: { rows: 1, kind: 'sport', look: { style: 'classic', dash: '#17181a', seat: '#1f2022', seatMaterial: 'leather', wheelStyle: 'race', lining: '#26272a', carpet: '#1c1c1e' } },
  extra: (b, p) => {
    bumperStrip(b, p, 'nose', 0.435, 0.8, 'plastic', '#17181a', 0.05);
    bumperStrip(b, p, 'tail', 0.44, 1.0, 'plastic', '#17181a', 0.07);
    chinLip(b, p, 'black', 0.03, 0.03);
    pillarVents(b, p);
    roofStripes(b, p);
  },
  bootExtra: (b, p) => tailSpoiler(b, p, 'boot', 1.22, 0.14, 0.045, 'black'),
  decor: (b, p, side) => {
    if (p.zone === 'bonnet' || (b.lod === 1 && p.zone === 'all')) stripes(b, p, TRACK, 'black');
    sideStrip(b, p, -1.86, 1.9, 0.72, 'black', 0.028, 0.003);
    if (p.zone === 'all' || p.zone === 0) wallText(b, p, p.car.wall.side(0.22, 0.4), 'S16', 0.11, 'black', { side, weight: 0.2 });
  },
};

export default carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'i4', horn: 'car' },
  physics: { mass: 920, power: 62, topSpeedKmh: 174, gears: [3.54, 2.4, 1.41, 1], redlineRpm: 6400, grip: 0.95, drift: 0.45, suspension: { hz: 1.6, damping: 0.42, travel: 0.14 }, brakeForce: 9000 },
});
