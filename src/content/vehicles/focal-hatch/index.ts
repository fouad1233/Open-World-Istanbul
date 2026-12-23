import { carDef, hatchShape, tailSpoiler, type CarSpec } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** A wedge: low pointed nose, window line climbing to the tail, creased flanks. */
const shape = hatchShape({ length: 4.36, width: 1.82, height: 1.47, wheelbase: 2.65, frontOverhang: 0.92, wheel: { radius: 0.316, width: 0.205 } }, {
  noseBow: 0.36, noseCorner: 0.34, tailBow: 0.13, tailCorner: 0.22, flare: [0.035, 0.042],
  belt: [[-2.18, 0.66], [-1.93, 0.75], [-1.26, 0.855], [0.06, 0.935], [1.39, 1.075], [2.18, 1.03]],
  flank: [[0, 0.075], [0.12, 0.035], [0.24, 0.012, 'corner'], [0.36, 0.03], [0.6, 0.012], [0.715, 0, 'corner'], [0.86, 0.028], [1, 0.064]],
  cabin: {
    cowl: -1.03, header: -0.2, roofEnd: 1.3, heel: 1.95,
    roof: [[-0.28, 1.385], [0.04, 1.458], [0.35, 1.47], [0.85, 1.438], [1.32, 1.37]],
  },
});

const spec: CarSpec = {
  shape,
  panels: { rear: 'hatch', cladding: ['black', 0.09], glassEnd: [1.52, 1.05], glassBand: [0.06, 0.88], trim: '#2c2d31' },
  wheels: { rim: 'aero', rimSize: 0.7, color: '#8d9298' },
  head: [{ shape: [[0.56, 0.665], [0.6, 0.71], [0.95, 0.775], [1.36, 0.875], [1.38, 0.83], [1.08, 0.7], [0.8, 0.65]], round: [0.015, 0.015, 0, 0.012, 0.012, 0.025, 0.015], look: 'projector', strip: 'bottom', indicator: 0.16 }],
  // Tail lamps climb from the bumper shoulder up into the pillar.
  tail: [{ shape: [[0.6, 0.93], [0.82, 1.06], [1.06, 1.12], [1.1, 0.98], [0.96, 0.87], [0.7, 0.855]], round: 0.022, look: 'led', indicator: 0.24, reverse: 0.14, frame: 'black' }],
  grilles: [
    { shape: [[0, 0.62], [0.44, 0.63], [0.5, 0.7], [0, 0.705]], look: 'bars', count: 3, frame: 'chrome', barTint: '#aeb3b9', round: 0.014 },
    // The big six-cornered mouth.
    { shape: [[0, 0.24], [0.42, 0.24], [0.6, 0.41], [0.47, 0.54], [0, 0.545]], look: 'slats', count: 7, round: 0.025 },
    { shape: [[0.72, 0.29], [0.93, 0.34], [1.06, 0.55], [0.84, 0.47]], look: 'closed', round: 0.02 },
    { shape: [[0, 0.3], [0.56, 0.3], [0.66, 0.46], [0, 0.46]], look: 'closed', end: 'tail' },
  ],
  seams: { front: [[1.14, 0.69]], rear: [[1.06, 0.8]] },
  badge: { shape: 'shield', front: 0.664, rear: 0.95, size: 0.04, color: '#4d6b57' },
  plates: { front: 0.45, rear: 0.69, rearOnBoot: true },
  exhaust: { x: 0.52, y: 0.28, style: 'hidden' },
  aerial: 'whip',
  cabin: { look: { dash: '#1b1c1f', seat: '#2b2e35', strip: 'steel', style: 'modern' } },
  bootExtra: (b, p) => tailSpoiler(b, p, 'roof', 1.16, 0.22, 0.012),
};

export default carDef(manifest, spec, {
  drive: 'front', sound: { engine: 'diesel', horn: 'car' },
  physics: { mass: 1320, power: 88, topSpeedKmh: 196, gears: [3.58, 1.93, 1.28, 0.95, 0.76, 0.63], redlineRpm: 5000, grip: 1.02, suspension: { hz: 1.5, damping: 0.42, travel: 0.16 } },
});
