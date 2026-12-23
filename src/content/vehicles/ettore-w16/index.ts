import type { ModelBuilderApi, Vec3 } from '@contracts';
import { carDef, chinLip, diffuser, supercarShape, tailSpoiler, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import { cLine, twoTone } from './two-tone.ts';
import manifest from './vehicle.json' with { type: 'json' };

const bump = (x: number, at: number, width: number): number => Math.exp(-(((x - at) / width) ** 2));

/** Taller and rounder than its rivals: a blunt nose around the horseshoe, a drop-shaped tail. */
const shape = supercarShape({ length: 4.544, width: 2.038, height: 1.212, wheelbase: 2.711, frontOverhang: 0.98, wheel: { radius: 0.34, width: 0.28 } }, {
  rearWheel: { radius: 0.358, width: 0.35 }, tuck: 0.028,
  spine: [[-2.272, 0.6], [-2.06, 0.665], [-1.29, 0.775], [-0.9, 0.83], [0.95, 0.93], [1.42, 0.935], [1.95, 0.9], [2.272, 0.85]],
  belt: [[-2.272, 0.57], [-1.95, 0.69], [-1.3, 0.83], [-0.55, 0.785], [0.2, 0.79], [0.85, 0.89], [1.42, 0.965], [1.95, 0.925], [2.272, 0.86]],
  waist: [[-2.272, 0.86], [-1.29, 0.99], [-0.5, 0.945], [0.2, 0.945], [0.9, 1.0], [1.42, 1.019], [2.272, 0.93]],
  flank: [[0, 0.1], [0.12, 0.04], [0.28, 0.035], [0.5, 0.045], [0.72, 0.01], [0.86, 0.03], [1, 0.085]],
  nose: [[0.12, 0.08], [0.2, 0.02], [0.34, 0], [0.48, 0.02], [0.6, 0.09]], tail: [[0.22, 0.24], [0.38, 0.15], [0.55, 0.09], [0.72, 0.03], [0.85, 0]],
  noseBow: 0.4, noseCorner: 0.42, tailBow: 0.22, tailCorner: 0.36, shoulder: [0.1, 0.08, 0.04], crown: 0.2,
  deckSculpt: (x, z) => 0.03 * bump(x, 0.74, 0.18) * bump(z, -1.29, 0.42),
  cabin: {
    cowl: -1.02, header: -0.12, roofEnd: 0.46, heel: 1.5, roof: [[-0.2, 1.14], [0.12, 1.212], [0.48, 1.175]], roofWidth: [[-0.2, 0.5], [0.12, 0.51], [0.46, 0.42]],
    screenBow: [0.5, 0.22], screenCorner: [0.3, 0.2], heelBow: [0.34, 0.12], heelCorner: [0.42, 0.2], bulge: [0.045, 0.055, 0.05],
  },
});

/** Fine keel along the centre line, from the horseshoe over the roof to the tail. */
function keel(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const { deck, roof, glass: g } = p.car, c = shape.cabin;
  const ridge = (from: number, to: number, y: (z: number) => number): Vec3[] => Array.from({ length: 9 }, (_, i) => {
    const z = from + ((to - from) * i) / 8;
    return [0, y(z), z];
  });
  b.mat('steel', '#c9cdd1').ao(1).tube(ridge(c.header + 0.06, c.roofEnd - 0.03, (z) => roof.height(0, z)), 0.008, { segments: 6 });
  b.mat('black').tube(Array.from({ length: 7 }, (_, i) => g.at(...g.backlight(0, 0.94 - i * 0.15))), 0.008, { segments: 6 });
  b.mat('steel', '#c9cdd1').tube(ridge(c.heel + 0.06, 2.1, (z) => deck.height(0, z)), 0.008, { segments: 6 });
}

const spec: CarSpec = {
  shape,
  doors: 1,
  engine: 'rear',
  panels: { rear: 'engine', bonnetWidth: 0.62, bootWidth: 0.62, bootSill: 0.835, frameless: true, frame: 'black', pillar: 'black', cladding: ['carbon', 0.1], trim: '#1c1d20', glassEnd: [0.44, 0.16], pillars: [0.05, 0.13] },
  wheels: { rim: 'turbine', rimSize: 0.78, color: '#a9aeb4', calliper: '#2f7fd6' },
  head: [{ shape: [[0.42, 0.565], [0.46, 0.612], [0.8, 0.678], [1.12, 0.745], [1.2, 0.735], [1.1, 0.67], [0.76, 0.605]], round: 0.012, look: 'matrix', count: 4, strip: 'top', depth: 0.05 }],
  tail: [{ shape: [[0, 0.755], [0, 0.79], [0.8, 0.795], [1.06, 0.77], [1.04, 0.735], [0.8, 0.758]], round: 0.008, look: 'bar', indicator: 0.14, depth: 0.025 }],
  grilles: [
    { shape: [[0, 0.17], [0.13, 0.17], [0.185, 0.27], [0.2, 0.4], [0.15, 0.5], [0.07, 0.535], [0, 0.54]], round: 0.04, look: 'mesh', count: 7, frame: 'chrome', frameWidth: 0.026, depth: 0.06 },
    { shape: [[0.3, 0.17], [0.31, 0.29], [0.5, 0.37], [0.95, 0.43], [1.06, 0.36], [0.94, 0.19]], round: 0.03, look: 'slats', count: 4, depth: 0.08 },
    { shape: [[0, 0.45], [0.74, 0.45], [0.95, 0.58], [0.98, 0.69], [0, 0.715]], round: 0.03, look: 'slats', count: 7, end: 'tail', depth: 0.08 },
    { shape: [[0, 0.24], [0.62, 0.24], [0.8, 0.4], [0, 0.4]], look: 'closed', end: 'tail' },
  ],
  scoops: [{ outline: [[0.55, 0.36], [0.54, 0.72], [0.62, 0.7], [0.685, 0.58], [0.68, 0.46]], depth: 0.1, edge: 'black' }],
  mirror: 'sport', handle: 'none', aerial: null, wipers: 1,
  plates: { front: 0.22, rear: 0.56 },
  exhaust: { x: 0.1, y: 0.345, style: 'square', r: 0.06 },
  cabin: { rows: 1, kind: 'sport', look: { dash: '#1b2a45', seat: '#2a4a7c', seatMaterial: 'leather', wheelStyle: 'three', strip: 'steel', lining: '#25272b', handbrake: false } },
  extra: (b, p) => {
    chinLip(b, p, 'carbon', 0.014, 0.025);
    diffuser(b, p, 1.25, 6);
    cLine(b, p);
    keel(b, p);
  },
  bootExtra: (b, p) => tailSpoiler(b, p, 'boot', 1.62, 0.2, 0.03, 'carbon'),
};

const def = carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'v12', horn: 'car' },
  physics: { mass: 1995, power: 1050, topSpeedKmh: 420, redlineRpm: 6900, gears: [3.2, 2.15, 1.55, 1.18, 0.94, 0.77, 0.62], grip: 1.45, drift: 0.2, downforce: 1300 },
});
const { build } = def;
def.build = (b, o) => twoTone(b, () => build(b, o));

export default def;
