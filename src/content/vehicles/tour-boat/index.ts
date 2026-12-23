import type { SeatDef, VehicleDef } from '@contracts';
import { boatColliders } from '@kit/boat/index.ts';
import { draw, HELM, MAIN, UPPER } from './build.ts';
import manifest from './vehicle.json' with { type: 'json' };

const guest = (n: number, x: number, z: number): SeatDef => ({ id: `passenger.${n}`, role: 'passenger', position: [x, UPPER + 0.42, z], entry: [x < 0 ? -4.6 : 4.6, MAIN, 11], pose: 'sit-ride' });

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 115000, power: 440, topSpeedKmh: 22, length: 29, beam: 7.6, draft: 1.5, turnRate: 0.2, planing: 0 },
  wheels: [],
  seats: [
    { id: 'driver', role: 'driver', position: [0, UPPER + 0.45, HELM[2]], entry: [4.6, MAIN, 11], pose: 'stand' },
    guest(1, -1.9, -2.9), guest(2, 1.9, -2.9), guest(3, -1.9, -1.3), guest(4, 1.9, -1.3), guest(5, -1.9, 3.5), guest(6, 1.9, 3.5), guest(7, -1.9, 8.3), guest(8, 1.9, 8.3),
  ],
  sound: { engine: 'marine-diesel', horn: 'ferry' },
  get colliders() {
    return boatColliders(manifest.id, draw);
  },
  build: draw,
};

export default def;
