import type { SeatDef, VehicleDef, Vec3 } from '@contracts';
import { boatColliders } from '@kit/boat/index.ts';
import { drawYacht, HELM } from './body.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Loungers on the sun deck and the sofa on the aft deck. */
const guests = ([[-1.6, 11.65, 5.6], [1.6, 11.65, 5.6], [-1.2, 3.25, 24.6], [1.2, 3.25, 24.6]] as Vec3[]).map((position, i): SeatDef => ({
  id: `passenger.${i + 1}`, role: 'passenger', position, entry: [position[0] * 1.8, position[1] - 0.45, position[2] - 1], pose: 'sit-ride',
}));

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 900000, power: 4400, topSpeedKmh: 33, length: 60, beam: 11, draft: 3, turnRate: 0.14, planing: 0.1 },
  wheels: [],
  seats: [{ id: 'driver', role: 'driver', position: HELM, entry: [2.4, HELM[1] - 0.45, -3], pose: 'sit-drive' }, ...guests],
  sound: { engine: 'marine-diesel', horn: 'ferry' },
  get colliders() {
    return boatColliders(manifest.id, (b) => drawYacht(b));
  },
  build: (b) => drawYacht(b, b.lod > 0),
};

export default def;
