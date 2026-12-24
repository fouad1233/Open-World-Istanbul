import type { SeatDef, VehicleDef } from '@contracts';
import { boatColliders } from '@kit/boat/index.ts';
import { drawCarFerry, DECK, HELM, TOP } from './body.ts';
import manifest from './vehicle.json' with { type: 'json' };

const passengers = [[-4, -15], [4, -15], [-4, 15], [4, 15]].map(([x, z], i): SeatDef => ({
  id: `passenger.${i + 1}`, role: 'passenger', position: [x!, TOP + 0.67, z!], entry: [6.2, DECK, z!], pose: 'sit-ride',
}));

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 1400000, power: 1800, topSpeedKmh: 22, length: 82, beam: 16.4, draft: 2.4, turnRate: 0.08, planing: 0 },
  wheels: [],
  seats: [{ id: 'driver', role: 'driver', position: HELM, entry: [2.6, HELM[1], -7], pose: 'stand' }, ...passengers],
  sound: { engine: 'marine-diesel', horn: 'ferry' },
  get colliders() {
    return boatColliders(manifest.id, (b) => drawCarFerry(b));
  },
  build: (b) => drawCarFerry(b, b.lod > 0),
};

export default def;
