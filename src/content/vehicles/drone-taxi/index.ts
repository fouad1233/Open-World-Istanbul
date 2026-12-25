import type { VehicleDef } from '@contracts';
import manifest from './vehicle.json' with { type: 'json' };
import { droneTaxi, SEATS } from './model.ts';

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'helicopter', mass: 620, lift: 1.6, topSpeedKmh: 130, agility: 1.2 },
  wheels: [],
  seats: SEATS,
  sound: { engine: 'electric', horn: 'car' },
  colliders: [
    { shape: 'box', center: [0, 1.12, 0], halfExtents: [0.78, 0.68, 1.55] },
    { shape: 'box', center: [0.78, 0.1, 0], halfExtents: [0.06, 0.1, 1.05] },
    { shape: 'box', center: [-0.78, 0.1, 0], halfExtents: [0.06, 0.1, 1.05] },
    { shape: 'box', center: [2.0, 0.82, 0], halfExtents: [0.9, 0.22, 1.9] },
    { shape: 'box', center: [-2.0, 0.82, 0], halfExtents: [0.9, 0.22, 1.9] },
  ],
  build: (b, { livery }) => droneTaxi(b, livery),
};

export default def;
