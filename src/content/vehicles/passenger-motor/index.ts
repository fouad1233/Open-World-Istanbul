import type { SeatDef, VehicleDef } from '@contracts';
import { boatColliders } from '@kit/boat/index.ts';
import { draw, HELM, MAIN, ROOF } from './build.ts';
import manifest from './vehicle.json' with { type: 'json' };

const guest = (n: number, x: number, y: number, z: number): SeatDef => ({ id: `passenger.${n}`, role: 'passenger', position: [x, y + 0.42, z], entry: [x < 0 ? -3.2 : 3.2, MAIN, 5.6], pose: 'sit-ride' });

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 34000, power: 190, topSpeedKmh: 20, length: 17, beam: 5, draft: 1.1, turnRate: 0.28, planing: 0 },
  wheels: [],
  seats: [
    { id: 'driver', role: 'driver', position: [0, ROOF + 0.88, HELM[2]], entry: [3.2, MAIN, 5.6], pose: 'sit-drive' },
    guest(1, -0.95, ROOF, -0.3), guest(2, 0.95, ROOF, -0.3), guest(3, -0.95, ROOF, 2.2), guest(4, 0.95, ROOF, 2.2),
    guest(5, -1, MAIN, 0.1), guest(6, 1, MAIN, 0.1), guest(7, 0, MAIN, 6.9),
  ],
  sound: { engine: 'marine-diesel', horn: 'ferry' },
  get colliders() {
    return boatColliders(manifest.id, draw);
  },
  build: draw,
};

export default def;
