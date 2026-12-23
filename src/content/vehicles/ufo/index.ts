import type { VehicleDef } from '@contracts';
import manifest from './vehicle.json' with { type: 'json' };
import { SEATS, ufo } from './model.ts';

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'helicopter', mass: 1500, lift: 2.6, topSpeedKmh: 520, agility: 2.2 },
  wheels: [],
  seats: SEATS,
  sound: { engine: 'electric', horn: 'melody' },
  colliders: [
    { shape: 'box', center: [0, 0.3, -2.68], halfExtents: [0.3, 0.3, 0.3] },
    { shape: 'box', center: [2.32, 0.3, 1.34], halfExtents: [0.3, 0.3, 0.3] },
    { shape: 'box', center: [-2.32, 0.3, 1.34], halfExtents: [0.3, 0.3, 0.3] },
    { shape: 'box', center: [0, 1.35, 0], halfExtents: [2.5, 0.6, 2.5] },
    { shape: 'box', center: [0, 2.45, 0], halfExtents: [1.3, 0.5, 1.3] },
  ],
  build: (b, { livery }) => ufo(b, livery),
};

export default def;
