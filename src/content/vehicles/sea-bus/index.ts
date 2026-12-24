import type { SeatDef, VehicleDef } from '@contracts';
import { boatColliders } from '@kit/boat/index.ts';
import { drawSeaBus, DECK, HELM } from './body.ts';
import manifest from './vehicle.json' with { type: 'json' };

const passengers = [[-3.4, -6], [3.4, -6], [-3.4, 0], [3.4, 0], [-3.4, 7], [3.4, 7]].map(([x, z], i): SeatDef => ({
  id: `passenger.${i + 1}`, role: 'passenger', position: [x!, DECK + 0.45, z!], entry: [4.6, DECK, 4], pose: 'sit-ride',
}));

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  // Real boats of this size: about 450 seats, two water jets, 32 knots.
  physics: { type: 'boat', mass: 190000, power: 4000, topSpeedKmh: 60, length: 36, beam: 10.2, draft: 1.3, turnRate: 0.22, planing: 0.15 },
  wheels: [],
  seats: [{ id: 'driver', role: 'driver', position: HELM, entry: [1.6, HELM[1] - 0.45, -5], pose: 'sit-drive' }, ...passengers],
  sound: { engine: 'marine-diesel', horn: 'ferry' },
  get colliders() {
    return boatColliders(manifest.id, (b) => drawSeaBus(b));
  },
  build: (b) => drawSeaBus(b, b.lod > 0),
};

export default def;
