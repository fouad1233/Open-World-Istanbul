import type { VehicleDef } from '@contracts';
import { wheelDefs } from '@kit/aircraft/index.ts';
import { aerobatic, SEAT, WHEELS } from './model.ts';
import manifest from './vehicle.json' with { type: 'json' };

const WHITE = 'metal-painted#f4f2ea', INK = 'metal-painted#1a2030';
/** `gunes` white with rays in the primary paint, `gece` dark with rays in the primary paint. */
const LIVERIES = {
  gunes: { base: WHITE, ray: 'paint', accent: INK, number: '34', registration: 'TC-TKL' },
  gece: { base: INK, ray: 'paint', accent: WHITE, number: '7', registration: 'TC-PRN' },
} as const;

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'plane', mass: 760, thrust: 5200, wingArea: 9.6, wingSpan: 7.5, stallSpeedKmh: 106, topSpeedKmh: 390, pitchRate: 2.6, rollRate: 6.6, yawRate: 1.3, floats: false },
  wheels: wheelDefs(WHEELS),
  seats: [{ id: 'driver', role: 'driver', position: SEAT, entry: [-1.1, 0, 1.9], pose: 'sit-drive' }],
  sound: { engine: 'propeller', horn: 'none' },
  colliders: [
    { shape: 'box', center: [0, 1.25, -0.9], halfExtents: [0.4, 0.6, 1.8] }, { shape: 'box', center: [0, 1.0, 2.1], halfExtents: [0.25, 0.4, 1.6] },
    { shape: 'box', center: [0, 1.0, -0.45], halfExtents: [3.75, 0.09, 0.65] }, { shape: 'box', center: [0, 0.75, 3.1], halfExtents: [1.55, 0.05, 0.5] }, { shape: 'box', center: [0, 1.35, 3.5], halfExtents: [0.05, 0.6, 0.5] },
  ],
  build: (b, { livery }) => aerobatic(b, LIVERIES[livery as keyof typeof LIVERIES] ?? LIVERIES.gunes),
};

export default def;
