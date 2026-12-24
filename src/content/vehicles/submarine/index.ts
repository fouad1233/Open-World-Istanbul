import type { VehicleDef } from '@contracts';
import { boatColliders } from '@kit/boat/index.ts';
import { drawSubmarine, HELM } from './body.ts';
import manifest from './vehicle.json' with { type: 'json' };

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 17000, power: 90, topSpeedKmh: 18, length: 8, beam: 2.6, draft: 1.4, turnRate: 0.7, planing: 0 },
  wheels: [],
  seats: [
    { id: 'driver', role: 'driver', position: HELM, entry: [1.8, 1.1, 0.4], pose: 'sit-drive' },
    { id: 'passenger.1', role: 'passenger', position: [-HELM[0], HELM[1], HELM[2]], entry: [-1.8, 1.1, 0.4], pose: 'sit-ride' },
  ],
  sound: { engine: 'electric', horn: 'boat' },
  get colliders() {
    return boatColliders(manifest.id, (b) => drawSubmarine(b));
  },
  build: (b) => drawSubmarine(b, b.lod === 2),
};

export default def;
