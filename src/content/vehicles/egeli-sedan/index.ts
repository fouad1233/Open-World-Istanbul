import { carDef, saloonShape, sideStrip, type CarSpec } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Long rounded nose, fast windscreen, high short boot: the roof runs out into the lid. */
const shape = saloonShape({ length: 4.53, width: 1.79, height: 1.5, wheelbase: 2.64, frontOverhang: 0.91, wheel: { radius: 0.316, width: 0.205 } }, {
  noseBow: 0.3, noseCorner: 0.34, flare: [0.028, 0.028],
  spine: [[-2.265, 0.71], [-2.015, 0.79], [-1.355, 0.9], [-0.96, 0.985], [1.18, 1.085], [2.115, 1.075], [2.265, 1.04]],
  belt: [[-2.265, 0.7], [-2.015, 0.765], [-1.355, 0.845], [-0.04, 0.93], [1.285, 1.015], [2.265, 1.0]],
  cabin: {
    cowl: -1.09, header: -0.24, roofEnd: 0.86, heel: 1.62,
    roof: [[-0.32, 1.415], [0.02, 1.488], [0.28, 1.5], [0.58, 1.475], [0.88, 1.41]],
  },
});

const spec: CarSpec = {
  shape,
  panels: { glassTrim: 'chrome', glassEnd: [1.3, 0.86], cladding: ['black', 0.07], bootSill: 0.66 },
  wheels: { rim: 'cover', rimSize: 0.68, color: '#c2c5c9' },
  head: [{ shape: [[0.47, 0.645], [0.49, 0.715], [0.82, 0.745], [1.2, 0.835], [1.26, 0.815], [1.03, 0.7], [0.78, 0.648]], round: [0.02, 0.02, 0, 0.025, 0.02, 0.02, 0.02], look: 'projector', strip: 'top', indicator: 0.14 }],
  tail: [{ shape: [[0.34, 0.86], [0.35, 0.975], [0.8, 0.995], [1.16, 0.985], [1.2, 0.95], [0.98, 0.855], [0.7, 0.84]], round: 0.022, look: 'led', indicator: 0.22, reverse: 0.16 }],
  grilles: [
    // The wide mouth with its dotted mesh between the lamps.
    { shape: [[0, 0.585], [0.4, 0.595], [0.45, 0.715], [0, 0.72]], look: 'cells', count: 7, frame: 'chrome', barTint: '#b9bec4', round: 0.022 },
    { shape: [[0, 0.265], [0.43, 0.265], [0.52, 0.37], [0, 0.375]], look: 'cells', count: 9 },
    { shape: [[0.66, 0.3], [0.9, 0.32], [0.98, 0.45], [0.7, 0.44]], look: 'closed', round: 0.03 },
    { shape: [[0, 0.3], [0.55, 0.3], [0.64, 0.43], [0, 0.43]], look: 'closed', end: 'tail' },
  ],
  seams: { front: [[1.2, 0.72]], rear: [[1.12, 0.84]] },
  badge: { shape: 'wing', front: 0.66, rear: 0.975, size: 0.042, color: '#9aa3ad' },
  plates: { front: 0.47, rear: 0.73, rearOnBoot: true },
  exhaust: { x: -0.52, y: 0.27, style: 'hidden' },
  aerial: 'fin',
  cabin: { look: { dash: '#232427', seat: '#35373d', strip: 'steel', style: 'modern' } },
  decor: (b, p) => {
    // Chrome line along the foot of the doors.
    sideStrip(b, p, -0.82, 0.88, 0.34, 'chrome', 0.018, 0.006);
  },
};

export default carDef(manifest, spec, {
  drive: 'front', sound: { engine: 'diesel', horn: 'car' },
  physics: { mass: 1270, power: 66, topSpeedKmh: 182, gears: [3.91, 2.16, 1.35, 0.97, 0.77], redlineRpm: 4800 },
});
