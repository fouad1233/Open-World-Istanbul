import type { ModelBuilderApi } from '@contracts';
import { carBody, carDef, diffuser, hatchShape, rearWing, rollCage, slab, splitter, tailSpoiler, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import { banner, divePlanes, label, lidNumber, patch, startNumber } from './decals.ts';
import manifest from './vehicle.json' with { type: 'json' };

const RED = 'metal-painted#d8121f', INK = 'metal-painted#17191d', NUMBER = '7';

/** Five-door fastback with the wide wheel boxes of a touring car. */
const shape = hatchShape({ length: 4.65, width: 1.95, height: 1.33, wheelbase: 2.74, frontOverhang: 0.96, wheel: { radius: 0.33, width: 0.25 }, clearance: 0.095 }, {
  tuck: 0.012, archGap: 0.025, flare: [0.02, 0.02],
  spine: [[-2.325, 0.68], [-2.05, 0.755], [-1.365, 0.845], [-0.85, 0.895], [1.3, 0.985], [2.0, 0.97], [2.325, 0.94]],
  belt: [[-2.325, 0.64], [-2.05, 0.725], [-1.365, 0.825], [0, 0.86], [1.375, 0.925], [2.325, 0.89]],
  waist: [[-2.325, 0.83], [-1.365, 0.9], [0, 0.9], [1.375, 0.9], [2.325, 0.83]],
  flank: [[0, 0.012], [0.12, 0, 'corner'], [0.3, 0.03], [0.62, 0.02, 'corner'], [0.74, 0.004, 'corner'], [0.88, 0.02], [1, 0.05]],
  nose: [[0.1, 0.02], [0.18, 0], [0.36, 0.02], [0.52, 0.01], [0.68, 0.07]],
  tail: [[0.18, 0.12], [0.34, 0.03, 'corner'], [0.52, 0.01], [0.6, 0.05, 'corner'], [0.8, 0.04], [0.94, 0]],
  noseBow: 0.3, noseCorner: 0.26, tailBow: 0.14, tailCorner: 0.2,
  // Boxes over the wheels that end in a clear edge.
  flankSculpt: (z, y) => [-1.365, 1.375].reduce((sum, axle) => sum + 0.055 * edge((0.56 - Math.abs(z - axle)) / 0.2) * edge((0.8 - y) / 0.15), 0),
  cabin: {
    cowl: -1.005, header: -0.18, roofEnd: 1.02, heel: 2.0, roof: [[-0.26, 1.27], [0.2, 1.33], [0.6, 1.315], [1.04, 1.25]], roofWidth: [[-0.26, 0.56], [0.4, 0.585], [1.02, 0.5]],
    screenBow: [0.32, 0.13], heelBow: [0.16, 0.1],
  },
});

/** 0 below 0, 1 above 1, soft between. */
function edge(t: number): number {
  const k = Math.min(1, Math.max(0, t));
  return k * k * (3 - 2 * k);
}

/** Two necks that rise from the tailgate and hold the wing from above. */
function swanNecks(b: ModelBuilderApi, p: Panels): void {
  if (b.lod === 2) return;
  const low = p.car.deck.height(0.45, 1.94) - 0.02, y = p.car.deck.height(0, 2.06) + 0.25;
  b.mirrorX((c) => c.at({ x: 0.45 }, (d) => slab(d.mat('iron-black').ao(1), [[1.86, low], [2.02, low], [1.99, y + 0.03], [2.05, y + 0.07], [2.18, y + 0.05], [2.18, y + 0.0], [2.24, y + 0.0], [2.24, y + 0.09], [2.05, y + 0.125], [1.93, y + 0.06]], 0.014)));
}

/** A slightly wider grid on the big panels pays for the livery. */
const own = carBody(shape);
for (const surface of [own.wall, own.glass, own.roof]) surface.coarse = 1.3;

const spec: CarSpec = {
  shape,
  panels: { rear: 'hatch', bootSill: 0.62, bootWidth: 0.62, glassEnd: [1.62, 1.12], pillars: [0.08, 0.15], cladding: ['carbon', 0.11], trim: '#1d1e21', glassBand: [0.06, 0.9] },
  wheels: { rim: 'race', rimSize: 0.72, color: '#e9ebee', calliper: '#d8121f' },
  head: [{ shape: [[0.44, 0.585], [0.44, 0.64], [0.8, 0.705], [1.06, 0.735], [1.04, 0.665], [0.8, 0.59]], round: 0.012, look: 'led', strip: 'both', indicator: 0.16, depth: 0.04 }],
  tail: [{ shape: [[0.4, 0.7], [0.4, 0.79], [0.8, 0.81], [1.06, 0.79], [1.0, 0.71]], round: 0.015, look: 'led', strip: 'frame', indicator: 0.2, reverse: 0.16 }],
  grilles: [
    { shape: [[0, 0.52], [0.4, 0.52], [0.42, 0.6], [0.36, 0.635], [0, 0.65]], look: 'mesh', count: 6, frame: 'black', depth: 0.06 },
    { shape: [[0, 0.14], [0.5, 0.14], [0.56, 0.25], [0.44, 0.42], [0, 0.44]], look: 'cells', count: 7, frame: 'black', depth: 0.09 },
    { shape: [[0.66, 0.2], [0.68, 0.46], [0.9, 0.5], [0.97, 0.45], [0.92, 0.22]], look: 'mesh', count: 7, depth: 0.08 },
    { shape: [[0, 0.22], [0.7, 0.22], [0.8, 0.4], [0, 0.4]], look: 'closed', end: 'tail' },
  ],
  badge: { shape: 'shield', front: 0.6, rear: 0.76, size: 0.034, color: '#d8121f' },
  mirror: 'sport', handle: 'flush', aerial: null, wipers: 1,
  plates: { front: null, rear: 0.5 },
  exhaust: { x: 0, y: 0.31, style: 'single', r: 0.05 },
  cabin: { rows: 1, kind: 'sport', look: { dash: '#17181a', seat: '#a3121b', seatMaterial: 'fabric', wheelStyle: 'race', strip: 'carbon', lining: '#c9ccd0', handbrake: false } },
  decor: (b, p, side) => {
    // Red wedge from the front wheel up to the rear shoulder, thin dark companion above it.
    patch(b, p, [[-0.95, 0.2], [0.95, 0.2], [0.95, 0.5], [2.2, 0.68], [2.2, 0.84], [0.8, 0.7]], RED);
    patch(b, p, [[-0.95, 0.27], [0.86, 0.73], [0.86, 0.765], [-0.95, 0.35]], INK);
    patch(b, p, [[1.16, 0.805], [2.2, 0.865], [2.2, 0.885], [1.3, 0.835]], INK);
    startNumber(b, p, NUMBER, [-0.42, 0.6], 0.19, side);
    if (p.zone === 1) label(b, p, [0.5, 0.36], 'HONDAR', 0.09, 'white', side);
    if (p.zone === 0) label(b, p, [-0.05, 0.31], 'SİMİTÇİ', 0.06, 'white', side);
    if (p.zone === 'body') label(b, p, [1.95, 0.77], 'KORNA', 0.055, 'white', side);
  },
  extra: (b, p) => {
    splitter(b, p, 0.09);
    diffuser(b, p, 1.2, 6);
    divePlanes(b, p, [[0.98, 0.34, 1.28, 0.42, 0.07], [0.98, 0.5, 1.24, 0.56, 0.055]]);
    banner(b, p, 'HONDAR', RED, 'white', 0.82);
    rollCage(b, p, '#e4e6e8');
    lidNumber(b, p, 'roof', 0.4, NUMBER, 0.22);
    tailSpoiler(b, p, 'roof', 0.86, 0.12, 0.02, 'carbon');
  },
  bonnetExtra: (b, p) => lidNumber(b, p, 'deck', -1.45, NUMBER, 0.2),
  bootExtra: (b, p) => {
    rearWing(b, p, 2.06, 1.68, { height: 0.25, chord: 0.24, strut: 'ends' });
    swanNecks(b, p);
  },
};

export default carDef(manifest, spec, {
  drive: 'front', sound: { engine: 'i4', horn: 'car' },
  physics: { mass: 1265, power: 250, topSpeedKmh: 258, redlineRpm: 7000, gears: [3.0, 2.15, 1.65, 1.32, 1.08, 0.91], grip: 1.5, drift: 0.12, downforce: 900, suspension: { hz: 2.8, damping: 0.6, travel: 0.09 } },
});
