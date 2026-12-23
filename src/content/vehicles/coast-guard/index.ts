import type { SeatDef, VehicleDef } from '@contracts';
import { boatColliders } from '@kit/boat/index.ts';
import { draw, HELM, MAIN } from './build.ts';
import manifest from './vehicle.json' with { type: 'json' };

const crew = (n: number, x: number, y: number, z: number): SeatDef => ({ id: `passenger.${n}`, role: 'passenger', position: [x, y, z], entry: [x < 0 ? -4 : 4, MAIN, 8], pose: 'sit-ride' });

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'boat', mass: 90000, power: 2900, topSpeedKmh: 78, length: 27, beam: 6.3, draft: 1.35, turnRate: 0.35, planing: 0.55 },
  wheels: [],
  seats: [
    { id: 'driver', role: 'driver', position: [HELM[0], HELM[1] + 0.85, HELM[2] + 0.25], entry: [4, MAIN, 8], pose: 'sit-drive' },
    crew(1, -0.6, HELM[1] + 0.85, HELM[2] + 0.25), crew(2, 0.6, 2.2, 10.6), crew(3, -0.6, 2.2, 10.6),
  ],
  sound: { engine: 'marine-diesel', horn: 'ferry', siren: 'police' },
  get colliders() {
    return boatColliders(manifest.id, draw);
  },
  build: draw,
};

export default def;
