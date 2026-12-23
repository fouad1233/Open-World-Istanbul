import type { SeatDef, VehicleDef } from '@contracts';
import { boatColliders, speedboat } from '@kit/boat/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

const guest = (id: string, x: number, y: number, z: number): SeatDef => ({ id, role: 'passenger', position: [x, y, z], entry: [x < 0 ? -1.9 : 1.9, 0.4, z], pose: 'sit-ride' });

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 1750, power: 370, topSpeedKmh: 95, length: 7.2, beam: 2.45, draft: 0.48, turnRate: 1.1, planing: 1 },
  wheels: [],
  seats: [
    { id: 'driver', role: 'driver', position: [0.47, 0.41, -0.08], entry: [1.9, 0.4, 0], pose: 'sit-drive' },
    guest('passenger.1', -0.47, 0.41, -0.08), guest('passenger.2', -0.58, 0.48, 2.56), guest('passenger.3', 0.58, 0.48, 2.56), guest('passenger.4', 0, 0.48, 2.56),
  ],
  sound: { engine: 'outboard', horn: 'boat' },
  get colliders() {
    return boatColliders(manifest.id, (b) => speedboat(b));
  },
  build: (b) => speedboat(b),
};

export default def;
