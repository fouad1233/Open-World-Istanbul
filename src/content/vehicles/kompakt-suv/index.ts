import { bumperStrip, carDef, roofRails, suvShape, type CarSpec } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Tall and blunt with squared wheel arches, short windows and an upright tail. */
const shape = suvShape({ length: 4.34, width: 1.8, height: 1.63, wheelbase: 2.67, frontOverhang: 0.84, wheel: { radius: 0.344, width: 0.215 } }, {
  tuck: 0.012, archGap: 0.06, flare: [0.05, 0.055], noseBow: 0.17, noseCorner: 0.2, tailBow: 0.07, tailCorner: 0.14, crown: 0.75,
  cabin: { cowl: -0.93, header: -0.3, roofEnd: 1.5, heel: 1.96 },
});

const spec: CarSpec = {
  shape,
  panels: { rear: 'hatch', cladding: ['black', 0.19], archTrim: ['black', 0.085], glassEnd: [1.62, 1.35], glassBand: [0.06, 0.88], bootSill: 0.82, trim: '#2f3033' },
  wheels: { rim: 'aero', rimSize: 0.66, color: '#b6babf' },
  head: [{ shape: [[0.52, 0.8], [0.52, 0.91], [1.08, 0.935], [1.14, 0.9], [1.0, 0.8]], round: 0.022, look: 'projector', strip: 'both', indicator: 0.18 }],
  // Square lamps with four lit blocks.
  tail: [{ shape: [[0.72, 0.87], [0.72, 1.08], [0.97, 1.08], [0.97, 0.87]], round: 0.02, look: 'matrix', count: 4, indicator: 0.25, frame: 'black' }],
  grilles: [
    { shape: [[0, 0.795], [0.48, 0.8], [0.48, 0.915], [0, 0.915]], look: 'bars', count: 3, frame: 'chrome', barTint: '#c2c7cc', round: 0.012 },
    { shape: [[0, 0.4], [0.5, 0.4], [0.56, 0.56], [0, 0.56]], look: 'slats', count: 4, round: 0.03 },
    { shape: [[0, 0.42], [0.6, 0.42], [0.66, 0.55], [0, 0.55]], look: 'closed', end: 'tail' },
  ],
  badge: { shape: 'bars', front: 0.857, rear: 1.06, size: 0.05, color: '#c9ced3' },
  plates: { front: 0.69, rear: 0.98, rearOnBoot: true },
  seams: { front: [[1.14, 0.82]], rear: null },
  exhaust: null,
  aerial: 'fin',
  cabin: { look: { dash: '#232426', seat: '#3a3c40', strip: 'steel', style: 'modern' } },
  extra: (b, p) => {
    roofRails(b, p, -0.24, 1.42);
    // Silver guard plates under both bumpers.
    bumperStrip(b, p, 'nose', 0.34, 0.45, 'steel', undefined, 0.09);
    bumperStrip(b, p, 'tail', 0.37, 0.45, 'steel', undefined, 0.09);
  },
};

export default carDef(manifest, spec, {
  drive: 'all', sound: { engine: 'diesel', horn: 'car' },
  physics: { mass: 1340, power: 82, topSpeedKmh: 176, gears: [4.45, 2.59, 1.6, 1.11, 0.82, 0.66], redlineRpm: 4600, grip: 0.92, suspension: { hz: 1.25, damping: 0.38, travel: 0.23 } },
});
