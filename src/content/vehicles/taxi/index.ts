import type { ModelBuilderApi } from '@contracts';
import { carDef, onRoof, saloonShape, taxiSign, wallText, type CarSpec, type Panels } from '@kit/vehicle/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Taxi plates have a T behind the city code; the number is also painted on the doors. */
const PLATES = ['34 TAY 27', '34 TBE 58', '34 TCK 19', '34 TDM 41', '34 TEL 73', '34 TFS 06', '34 THR 35', '34 TKN 84'];
const plate = (seed: number): string => PLATES[Math.abs(seed) % PLATES.length]!;

const spec = (seed: number): CarSpec => ({
  shape,
  wheels: { rim: 'cover', rimSize: 0.68 },
  head: [{ shape: [[0.49, 0.615], [0.5, 0.69], [0.78, 0.735], [1.1, 0.785], [1.17, 0.765], [1.0, 0.665], [0.78, 0.605]], round: [0.02, 0.02, 0, 0.03, 0.02, 0.02, 0.02], look: 'projector', strip: 'bottom', indicator: 0.14 }],
  tail: [{ shape: [[0.36, 0.83], [0.36, 0.955], [0.72, 0.965], [1.02, 0.965], [1.08, 0.92], [0.9, 0.79], [0.66, 0.785]], round: 0.018, look: 'slats', indicator: 0.2, reverse: 0.18 }],
  grilles: [
    { shape: [[0, 0.62], [0.44, 0.62], [0.455, 0.69], [0.42, 0.715], [0, 0.72]], look: 'bars', count: 4, barTint: '#2a2c2f', frame: 'chrome' },
    { shape: [[0, 0.25], [0.44, 0.25], [0.54, 0.33], [0.47, 0.385], [0, 0.385]], look: 'cells', count: 9 },
    { shape: [[0.68, 0.29], [0.86, 0.31], [0.9, 0.4], [0.7, 0.4]], look: 'closed' },
  ],
  seams: { front: [[1.12, 0.69]], rear: [[1.02, 0.79]] },
  badge: { shape: 'shield', front: 0.672, rear: 0.9, size: 0.036, color: '#8d1420' },
  plates: { front: 0.44, rear: 0.73, rearOnBoot: true },
  exhaust: { x: -0.5, y: 0.27, r: 0.026 },
  aerial: 'whip',
  cabin: { look: { dash: '#2e2f31', seat: '#4a4d52', strip: 'steel' } },
  extra: (b, p) => onRoof(b, p, 0, -0.18, (c) => taxiSign(c), -0.012),
  doorExtra: (b, p, door) => {
    if (door.row === 0) number(b, p, plate(seed), door.side);
  },
});

const shape = saloonShape({ length: 4.53, width: 1.79, height: 1.5, wheelbase: 2.64, frontOverhang: 0.87, wheel: { radius: 0.325, width: 0.205 } });

function number(b: ModelBuilderApi, p: Panels, text: string, side: 1 | -1): void {
  wallText(b, p, p.car.wall.side(-0.32, 0.6), text, 0.085, 'black', { side });
}

export default carDef(manifest, spec(1), {
  drive: 'front', sound: { engine: 'diesel', horn: 'car' }, physics: { gears: [3.9, 2.2, 1.45, 1.05, 0.85] },
  livery: (_, seed) => spec(seed), plateOf: plate,
});
