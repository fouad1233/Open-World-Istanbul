import type { ModelBuilderApi } from '@contracts';
import { archCut, carBody, carDef, chinLip, coupeShape, onSurface, rearWing, rollCage, tailSpoiler, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import { banner, divePlanes, label, lidNumber, patch, startNumber } from './decals.ts';
import manifest from './vehicle.json' with { type: 'json' };

const LIME = 'metal-painted#c8f000', NIGHT = 'metal-painted#15131f';

/** Late-nineties coupé, dropped by 8 cm, with bolted-on arches and wheels that fill them to the edge. */
const shape = coupeShape({ length: 4.45, width: 1.86, height: 1.21, wheelbase: 2.525, frontOverhang: 0.93, wheel: { radius: 0.315, width: 0.255 }, clearance: 0.085 }, {
  rearWheel: { radius: 0.32, width: 0.295 }, tuck: -0.004, archGap: 0.012, flare: [0.075, 0.08],
  spine: [[-2.225, 0.545], [-1.98, 0.64], [-1.295, 0.77], [-0.72, 0.84], [1.2, 0.89], [1.9, 0.885], [2.225, 0.875]],
  belt: [[-2.225, 0.53], [-1.98, 0.635], [-1.295, 0.77], [-0.4, 0.795], [0.5, 0.82], [1.23, 0.855], [2.225, 0.85]],
  waist: [[-2.225, 0.8], [-1.295, 0.845], [0, 0.845], [1.23, 0.855], [2.225, 0.8]],
  flank: [[0, 0.0], [0.12, 0.004, 'corner'], [0.2, 0.03], [0.5, 0.015], [0.7, 0, 'corner'], [0.86, 0.02], [1, 0.05]],
  nose: [[0.085, 0], [0.2, 0.01], [0.38, 0.02], [0.545, 0.06]],
  tail: [[0.16, 0.08], [0.3, 0.02], [0.5, 0, 'corner'], [0.58, 0.035, 'corner'], [0.76, 0.03], [0.875, 0.02]],
  noseBow: 0.24, noseCorner: 0.2, tailBow: 0.13, tailCorner: 0.18, crown: 0.6, shoulder: [0.04, 0.035, 0.04],
  // Two folds that run from the lamps to the windscreen.
  deckSculpt: (x, z) => 0.016 * Math.exp(-(((x - 0.5) / 0.09) ** 2)) * Math.exp(-(((z + 1.25) / 0.5) ** 2)),
  cabin: {
    cowl: -0.72, header: 0.06, roofEnd: 0.84, heel: 1.52, roof: [[-0.02, 1.15], [0.3, 1.21], [0.6, 1.2], [0.86, 1.15]], roofWidth: [[-0.02, 0.535], [0.4, 0.56], [0.84, 0.49]],
    screenBow: [0.28, 0.12], heelBow: [0.2, 0.11],
  },
});

/** Bolts along the edge of the over-fenders. */
function rivets(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  b.mirrorX((c) => {
    c.mat('steel').ao(1);
    for (const axle of [0, 1] as const) {
      const line = archCut(p.car, axle, 0.068, 12);
      for (const q of line.slice(1, -1)) if (p.car.wall.at(...q)[1] > 0.26) onSurface(c, p.car.wall, q[0], q[1], (d) => d.at({ rx: -Math.PI / 2 }, (e) => e.cylinder(0.009, 0.006, { segments: 6 })), 0.002);
    }
  });
}

/** Intercooler in the open mouth, with its pipes. */
function intercooler(b: ModelBuilderApi, p: Panels): void {
  if (!b.detail) return;
  const z = p.car.noseAt(0.27) + 0.1;
  b.mat('steel', '#a9afb5').ao(0.85).box(0.86, 0.2, 0.05, { y: 0.17, z });
  for (let i = 0; i < 6; i++) b.mat('steel', '#dfe3e6').box(0.84, 0.007, 0.012, { y: 0.185 + i * 0.032, z: z - 0.028 });
  b.mirrorX((c) => c.mat('metal-painted', '#c8f000').tube([[0.4, 0.27, z], [0.5, 0.27, z + 0.02], [0.52, 0.32, z + 0.16]], 0.032, { segments: 8 }));
}

/** Big round tips that point up to the sky, as on every drift car. */
function pipe(b: ModelBuilderApi): void {
  if (b.lod === 2) return;
  b.at({ x: 0.5, y: 0.2, z: 2.12, rx: Math.PI / 2 - 0.22 }, (c) => {
    c.mat('steel').lathe([[0.05, -0.25], [0.056, 0.13], [0.049, 0.135], [0.046, 0.0]], { segments: b.detail ? 18 : 8, caps: false });
    c.mat('black').cylinder(0.046, 0.01, { y: 0.03, segments: 12 });
  });
}

/** A slightly wider grid on the big panels pays for the livery. */
const own = carBody(shape);
for (const surface of [own.wall, own.glass, own.roof]) surface.coarse = 1.3;

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { rear: 'boot', doorLean: -0.18, doors: [-0.72, 0.56], bootWidth: 0.58, bootSill: 0.56, glassEnd: [0.98, 0.62], pillars: [0.075, 0.15], trim: '#26222f', frameless: true, frame: 'black', archTrim: ['paint', 0.05] },
  wheels: { rim: 'star', rimSize: 0.76, color: '#c8f000', lip: 'chrome', calliper: '#ff3d9a' },
  rearWheels: { color: '#ff3d9a' },
  head: [{ shape: [[0.4, 0.415], [0.42, 0.485], [0.74, 0.555], [1.04, 0.655], [1.05, 0.57], [0.86, 0.455], [0.6, 0.405]], round: 0.018, look: 'projector', count: 2, strip: 'bottom', indicator: 0.18, depth: 0.05, bowl: 'dark' }],
  tail: [{ shape: [[0.36, 0.63], [0.36, 0.78], [0.8, 0.79], [1.02, 0.77], [0.94, 0.63]], round: 0.025, look: 'rings', count: 2, indicator: 0.2, depth: 0.04 }],
  grilles: [
    { shape: [[0, 0.425], [0.36, 0.425], [0.38, 0.47], [0, 0.48]], round: 0.012, look: 'mesh', count: 4, depth: 0.05 },
    { shape: [[0, 0.15], [0.56, 0.15], [0.62, 0.25], [0.52, 0.38], [0, 0.39]], round: 0.03, look: 'open', depth: 0.12 },
    { shape: [[0.7, 0.16], [0.72, 0.33], [0.88, 0.36], [0.94, 0.2]], look: 'mesh', count: 5, depth: 0.06 },
    { shape: [[0, 0.17], [0.4, 0.17], [0.46, 0.3], [0, 0.3]], look: 'closed', end: 'tail' },
  ],
  badge: { shape: 'disc', front: 0.505, size: 0.02, color: '#6a2fc4' },
  mirror: 'sport', handle: 'flush', aerial: null, wipers: 1,
  plates: { front: null, rear: 0.7, rearOnBoot: true, series: 'YAN' },
  exhaust: null,
  cabin: { rows: 1, kind: 'sport', look: { dash: '#1a1822', seat: '#c0187a', seatMaterial: 'fabric', wheelStyle: 'three', strip: 'carbon', lining: '#2b2836' } },
  decor: (b, p, side) => {
    // Torn brush strokes that sweep up towards the tail.
    patch(b, p, [[-0.8, 0.16], [0.85, 0.16], [0.85, 0.3], [0.55, 0.62], [0.42, 0.4], [0.2, 0.52], [0.05, 0.34], [-0.25, 0.42], [-0.4, 0.27], [-0.8, 0.25]], NIGHT);
    patch(b, p, [[-0.8, 0.265], [-0.42, 0.29], [-0.27, 0.45], [0.03, 0.37], [0.18, 0.56], [0.4, 0.44], [0.56, 0.68], [0.36, 0.54], [0.2, 0.62], [0, 0.43], [-0.3, 0.5], [-0.46, 0.33], [-0.8, 0.3]], LIME, 0.007);
    patch(b, p, [[1.62, 0.3], [2.05, 0.3], [2.05, 0.52], [1.86, 0.72], [1.78, 0.5], [1.68, 0.58]], NIGHT);
    if (p.zone === 0) {
      label(b, p, [-0.12, 0.69], 'YAN YAN', 0.085, 'white', side, 0.62);
    }
    if (p.zone === 'body') label(b, p, [1.84, 0.41], 'DUMAN', 0.05, 'white', side);
  },
  extra: (b, p) => {
    chinLip(b, p, 'carbon', 0.06, 0.02);
    divePlanes(b, p, [[0.8, 0.39, 1.04, 0.44, 0.06]]);
    banner(b, p, 'DUMAN ALTI', LIME, 'black', 0.81);
    rollCage(b, p, '#c8f000');
    rivets(b, p);
    intercooler(b, p);
    pipe(b);
  },
  bonnetExtra: (b, p) => {
    lidNumber(b, p, 'deck', -1.05, '34', 0.17, { field: LIME });
  },
  bootExtra: (b, p) => {
    tailSpoiler(b, p, 'boot', 1.36, 0.17, 0.07);
    rearWing(b, p, 1.92, 1.62, { height: 0.28, chord: 0.24 });
  },
};

export default carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'i6', horn: 'car' },
  physics: { mass: 1180, power: 330, topSpeedKmh: 245, redlineRpm: 8200, gears: [3.1, 2.1, 1.55, 1.2, 1, 0.82], maxSteerDeg: 52, grip: 1.12, drift: 0.95, downforce: 260, suspension: { hz: 2.4, damping: 0.55, travel: 0.09 } },
});
