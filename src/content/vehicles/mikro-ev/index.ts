import { bumperStrip, carDef, sideStrip, suvShape, type CarSpec } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** A box on four small wheels in the corners: nose and tail are the same shape, the glass is as tall as the doors. */
const shape = suvShape({ length: 2.41, width: 1.39, height: 1.52, wheelbase: 1.73, frontOverhang: 0.34, wheel: { radius: 0.279, width: 0.155 } }, {
  clearance: undefined, tuck: 0.008, archGap: 0.035, flare: [0.022, 0.022], noseBow: 0.07, noseCorner: 0.13, tailBow: 0.05, tailCorner: 0.12, shoulder: [0.04, 0.05, 0.04], crown: 0.5,
  sill: [[-1.205, 0.25], [-1.15, 0.2], [-0.5, 0.19], [0.5, 0.19], [1.15, 0.2], [1.205, 0.25]],
  spine: [[-1.205, 0.76], [-1.08, 0.85], [-0.86, 0.91], [-0.74, 0.95], [0.86, 0.95], [1.08, 0.9], [1.205, 0.82]],
  belt: [[-1.205, 0.73], [-1.05, 0.8], [-0.86, 0.85], [0, 0.88], [0.86, 0.9], [1.205, 0.8]],
  waist: [[-1.205, 0.62], [-0.86, 0.668], [0, 0.69], [0.86, 0.668], [1.205, 0.62]],
  flank: [[0, 0.05], [0.14, 0.015, 'corner'], [0.45, 0.008], [0.75, 0, 'corner'], [1, 0.04]],
  nose: [[0.25, 0.07], [0.36, 0.012], [0.55, 0], [0.68, 0.015], [0.76, 0.05]],
  tail: [[0.25, 0.07], [0.36, 0.012], [0.55, 0], [0.7, 0.015], [0.82, 0.05]],
  cabin: {
    cowl: -0.82, header: -0.5, roofEnd: 0.74, heel: 1.02, roofDrop: 0.04, seat: 0.004,
    roof: [[-0.58, 1.44], [-0.3, 1.505], [0.1, 1.52], [0.5, 1.505], [0.76, 1.45]],
    roofWidth: [[-0.58, 0.55], [0.1, 0.575], [0.74, 0.55]],
    screenBow: [0.12, 0.08], heelBow: [0.06, 0.05], screenCorner: [0.13, 0.1], heelCorner: [0.12, 0.1], bulge: [0.015, 0.02, 0.015], shoulder: [0.08, 0.06, 0.05],
  },
});

const lamp = [[0.3, 0.64], [0.31, 0.73], [0.56, 0.735], [0.57, 0.645]] as const;

const spec: CarSpec = {
  shape,
  doors: 1,
  panels: { rear: 'fixed', cladding: ['black', 0.2], archTrim: ['black', 0.05], glassEnd: [0.83, 0.77], glassBand: [0.05, 0.9], frame: 'black', roof: 'black', doorLean: -0.04, pillars: [0.09, 0.14], trim: '#44464a' },
  wheels: { rim: 'steel', rimSize: 0.66, color: '#2c2e31' },
  head: [{ shape: lamp, round: 0.04, look: 'round', count: 1, indicator: 0.25, frame: 'black' }],
  tail: [{ shape: lamp, round: 0.04, look: 'led', indicator: 0.25, frame: 'black' }],
  grilles: [
    // One black face panel, repeated at the back.
    { shape: [[0, 0.3], [0.5, 0.3], [0.56, 0.52], [0, 0.52]], look: 'closed', round: 0.06 },
    { shape: [[0, 0.3], [0.5, 0.3], [0.56, 0.52], [0, 0.52]], look: 'closed', end: 'tail', round: 0.06 },
  ],
  badge: { shape: 'disc', front: 0.68, rear: 0.68, size: 0.05, color: '#f08a2c' },
  plates: { front: 0.4, rear: 0.4 },
  seams: { front: null, rear: null },
  exhaust: null,
  aerial: 'fin',
  wipers: 1,
  cabin: { rows: 1, look: { dash: '#3a3c40', seat: '#4c5057', strip: 'chrome', style: 'modern' } },
  extra: (b, p) => {
    // Orange accents on the bumpers.
    bumperStrip(b, p, 'nose', 0.565, 0.4, 'plastic', '#f08a2c', 0.035);
    bumperStrip(b, p, 'tail', 0.565, 0.4, 'plastic', '#f08a2c', 0.035);
  },
  decor: (b, p) => sideStrip(b, p, -0.5, 0.52, 0.3, 'plastic#f08a2c', 0.045, 0.01),
};

export default carDef(manifest, spec, {
  drive: 'rear', sound: { engine: 'electric', horn: 'scooter' },
  physics: { mass: 540, power: 9, topSpeedKmh: 45, gears: [1], redlineRpm: 7000, grip: 0.82, drift: 0.15, brakeForce: 5000, maxSteerDeg: 42, suspension: { hz: 1.8, damping: 0.45, travel: 0.11 }, centreOfMass: [0, 0.45, 0] },
});
