import { bumperStrip, carDef, classicShape, sideStrip, type CarSpec } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Three boxes drawn with a ruler: flat bonnet, upright windows, a square boot as high as the bonnet. */
const shape = classicShape({ length: 4.09, width: 1.63, height: 1.41, wheelbase: 2.48, frontOverhang: 0.79, wheel: { radius: 0.288, width: 0.175 } }, {
  tuck: 0.035, archGap: 0.05, flare: [0.012, 0.01], noseBow: 0.06, noseCorner: 0.09, tailBow: 0.035, tailCorner: 0.07, shoulder: [0.025, 0.022, 0.022], crown: 0.85,
  spine: [[-2.045, 0.745], [-1.9, 0.775], [-1.255, 0.83], [-0.82, 0.87], [1.15, 0.93], [1.9, 0.925], [2.045, 0.91]],
  belt: [[-2.045, 0.73], [-1.9, 0.76], [-1.255, 0.805], [0, 0.845], [1.225, 0.885], [2.045, 0.875]],
  nose: [[0.21, 0.09], [0.36, 0.03], [0.47, 0.012], [0.745, 0.04]],
  tail: [[0.25, 0.09], [0.38, 0.03], [0.55, 0], [0.91, 0.035]],
  cabin: {
    cowl: -0.83, header: -0.24, roofEnd: 0.97, heel: 1.38,
    roof: [[-0.32, 1.345], [-0.05, 1.4], [0.35, 1.41], [0.75, 1.398], [0.99, 1.35]],
  },
});

const spec: CarSpec = {
  shape,
  panels: { cladding: ['black', 0.16], glassEnd: [1.2, 0.92], frame: 'black', doorLean: -0.08, pillars: [0.08, 0.17], trim: '#3b3834' },
  wheels: { rim: 'cover', rimSize: 0.66, color: '#b4b7ba' },
  head: [{ shape: [[0.33, 0.6], [0.33, 0.715], [0.8, 0.72], [0.82, 0.6]], round: 0.012, look: 'reflector', count: 1, indicator: 0.2, bowl: 'chrome', frame: 'black' }],
  tail: [{ shape: [[0.34, 0.645], [0.34, 0.85], [0.92, 0.855], [0.93, 0.645]], round: 0.012, look: 'slats', count: 4, indicator: 0.24, reverse: 0.16, frame: 'black' }],
  grilles: [
    { shape: [[0, 0.605], [0.3, 0.605], [0.3, 0.71], [0, 0.71]], look: 'bars', count: 5, frame: 'black', barTint: '#3a3d40', round: 0.008 },
    { shape: [[0, 0.3], [0.46, 0.3], [0.44, 0.38], [0, 0.38]], look: 'slats', count: 9, round: 0.012 },
    { shape: [[0, 0.335], [0.5, 0.335], [0.5, 0.4], [0, 0.4]], look: 'closed', end: 'tail' },
  ],
  seams: { front: [[0.85, 0.6]], rear: [[0.95, 0.63]] },
  badge: { shape: 'bars', front: 0.657, rear: 0.78, size: 0.04, color: '#c9ced3' },
  plates: { front: 0.46, rear: 0.74, rearOnBoot: true },
  handle: 'flap',
  exhaust: { x: -0.45, y: 0.28, r: 0.025 },
  aerial: 'whip',
  cabin: { look: { style: 'classic', dash: '#26231f', seat: '#4b4640', lining: '#b9b4a8' } },
  extra: (b, p) => {
    // The deep unpainted bumpers of its day.
    bumperStrip(b, p, 'nose', 0.5, 1.12, 'plastic', '#2a2c2e', 0.13);
    bumperStrip(b, p, 'tail', 0.53, 1.05, 'plastic', '#2a2c2e', 0.13);
  },
  decor: (b, p) => sideStrip(b, p, -1.95, 1.95, 0.52, 'plastic#2a2c2e', 0.065, 0.012),
};

export default carDef(manifest, spec, {
  drive: 'front', sound: { engine: 'i4', horn: 'car' },
  physics: { mass: 900, power: 46, topSpeedKmh: 158, gears: [3.73, 2.05, 1.32, 0.97, 0.8], redlineRpm: 6000, grip: 0.86, drift: 0.3, suspension: { hz: 1.2, damping: 0.34, travel: 0.19 } },
});
