import type { VehicleDef } from '@contracts';
import { boatColliders } from '@kit/boat/index.ts';
import { drawCaique, HELM, KIOSK } from './body.ts';
import manifest from './vehicle.json' with { type: 'json' };

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  // Rowed: 26 oarsmen make a few kilowatts, and about 7 knots in a sprint.
  physics: { type: 'boat', mass: 11000, power: 22, topSpeedKmh: 13, length: 32, beam: 3, draft: 0.5, turnRate: 0.3, planing: 0 },
  wheels: [],
  seats: [
    { id: 'driver', role: 'driver', position: HELM, entry: [2, 0.4, HELM[2]], pose: 'sit-drive' },
    { id: 'passenger.1', role: 'passenger', position: KIOSK, entry: [2, 0.4, KIOSK[2]], pose: 'sit-ride' },
  ],
  sound: { engine: 'none', horn: 'none' },
  get colliders() {
    return boatColliders(manifest.id, (b) => drawCaique(b));
  },
  build: (b) => drawCaique(b, b.lod > 0),
};

export default def;
