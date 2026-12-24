import type { SeatDef, VehicleDef, Vec3 } from '@contracts';
import { boatColliders } from '@kit/boat/index.ts';
import { drawGulet } from './body.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** On the sofa round the stern. */
const guests = ([[-1.4, 2.5, 10.4], [0, 2.5, 10.4], [1.4, 2.5, 10.4], [-2, 2.3, 8.6]] as Vec3[]).map((position, i): SeatDef => ({
  id: `passenger.${i + 1}`, role: 'passenger', position, entry: [3.9, 1.3, position[2]], pose: 'sit-ride',
}));

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 110000, power: 260, topSpeedKmh: 20, length: 24, beam: 6.6, draft: 2.2, turnRate: 0.22, planing: 0 },
  wheels: [],
  seats: [{ id: 'driver', role: 'driver', position: [0, 0.97, -0.6], entry: [3.9, 1.2, 0], pose: 'stand' }, ...guests],
  sound: { engine: 'marine-diesel', horn: 'boat' },
  get colliders() {
    return boatColliders(manifest.id, (b) => drawGulet(b));
  },
  build: (b) => drawGulet(b, b.lod === 2),
};

export default def;
