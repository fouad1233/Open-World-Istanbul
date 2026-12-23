import type { VehicleDef } from '@contracts';
import manifest from './vehicle.json' with { type: 'json' };
import { paramotor, SEATS, WHEELS } from './model.ts';

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  // A paratrike flies like a very slow aeroplane: a short roll, a stall below jogging speed of a cyclist.
  physics: { type: 'plane', mass: 230, thrust: 850, wingArea: 30, wingSpan: 10, stallSpeedKmh: 26, topSpeedKmh: 68, pitchRate: 0.55, rollRate: 0.8, yawRate: 0.5, floats: false },
  wheels: WHEELS,
  seats: SEATS,
  sound: { engine: 'propeller', horn: 'none' },
  colliders: [
    { shape: 'box', center: [0, 0.75, 0.1], halfExtents: [0.45, 0.6, 1.0] },
    { shape: 'box', center: [0, 1.05, 0.95], halfExtents: [0.75, 0.75, 0.12] },
    { shape: 'box', center: [0, 7.15, 0.1], halfExtents: [3.2, 0.25, 1.2] },
  ],
  build: (b, { livery }) => paramotor(b, livery),
};

export default def;
