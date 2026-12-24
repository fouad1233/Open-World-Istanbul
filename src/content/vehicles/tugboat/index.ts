import type { VehicleDef } from '@contracts';
import { boatColliders } from '@kit/boat/index.ts';
import { drawTug, HELM } from './body.ts';
import manifest from './vehicle.json' with { type: 'json' };

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 420000, power: 2400, topSpeedKmh: 24, length: 28, beam: 9.6, draft: 3.4, turnRate: 0.35, planing: 0 },
  wheels: [],
  seats: [
    { id: 'driver', role: 'driver', position: HELM, entry: [1.4, HELM[1], -3.6], pose: 'stand' },
    { id: 'passenger.1', role: 'passenger', position: [-1.2, HELM[1], -4.4], entry: [-1.4, HELM[1], -3.6], pose: 'stand' },
  ],
  sound: { engine: 'marine-diesel', horn: 'ferry' },
  get colliders() {
    return boatColliders(manifest.id, (b) => drawTug(b));
  },
  build: (b) => drawTug(b, b.lod > 0),
};

export default def;
