import type { VehicleDef } from '@contracts';
import manifest from './vehicle.json' with { type: 'json' };
import { flyingCarpet, SEATS } from './model.ts';

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'helicopter', mass: 140, lift: 2.2, topSpeedKmh: 180, agility: 1.8 },
  wheels: [],
  seats: SEATS,
  sound: { engine: 'none', horn: 'melody' },
  colliders: [{ shape: 'box', center: [0, 0.12, 0], halfExtents: [1.15, 0.12, 1.7] }],
  build: (b, { livery }) => flyingCarpet(b, livery),
};

export default def;
