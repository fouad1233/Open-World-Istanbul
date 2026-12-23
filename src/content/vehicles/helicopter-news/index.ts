import type { VehicleDef } from '@contracts';
import { newsHelicopter, utilityHelicopter, UTILITY_HELICOPTER_SEATS } from '@kit/aircraft/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'helicopter', mass: 1950, lift: 1.65, topSpeedKmh: 245, agility: 1 },
  wheels: [],
  seats: UTILITY_HELICOPTER_SEATS,
  sound: { engine: 'rotor', horn: 'none' },
  colliders: [
    { shape: 'box', center: [0, 1.39, -1.3], halfExtents: [0.9, 0.87, 1.8] },
    { shape: 'box', center: [0, 2.42, 0.8], halfExtents: [0.5, 0.32, 1.6] },
    { shape: 'box', center: [0, 1.75, 3.9], halfExtents: [0.22, 0.3, 2.6] },
    { shape: 'box', center: [0, 1.95, 6.8], halfExtents: [0.06, 1.0, 0.55] },
    { shape: 'box', center: [1.085, 0.24, -0.7], halfExtents: [0.06, 0.24, 1.75] },
    { shape: 'box', center: [-1.085, 0.24, -0.7], halfExtents: [0.06, 0.24, 1.75] },
  ],
  build: (b, { livery }) => (livery === 'charter' ? utilityHelicopter(b, { registration: 'TC-HKB', scheme: 'band' }) : newsHelicopter(b)),
};

export default def;
