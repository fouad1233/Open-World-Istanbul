import type { SeatDef, VehicleDef } from '@contracts';
import { boatColliders } from '@kit/boat/index.ts';
import { draw } from './build.ts';
import manifest from './vehicle.json' with { type: 'json' };

const guest = (n: number, x: number, z: number): SeatDef => ({ id: `passenger.${n}`, role: 'passenger', position: [x, 1.26, z], entry: [x < 0 ? -2.1 : 2.1, 0.5, 3.4], pose: 'sit-ride' });

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 3600, power: 300, topSpeedKmh: 62, length: 9.4, beam: 2.9, draft: 0.6, turnRate: 0.75, planing: 0.8 },
  wheels: [],
  seats: [
    { id: 'driver', role: 'driver', position: [0.42, 1.26, -0.55], entry: [2.1, 0.5, 3], pose: 'sit-drive' },
    guest(1, -0.58, 0.35), guest(2, 0.58, 0.35), guest(3, -0.58, 1.25), guest(4, 0.58, 1.25), guest(5, 0, 3.95),
  ],
  sound: { engine: 'outboard', horn: 'boat' },
  get colliders() {
    return boatColliders(manifest.id, draw);
  },
  build: draw,
};

export default def;
