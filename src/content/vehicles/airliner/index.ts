import type { ColliderShape, VehicleDef } from '@contracts';
import { airliner, airlinerLayout, wheelDefs } from '@kit/aircraft/index.ts';
import { LALE, tulipLivery } from './livery.ts';
import manifest from './vehicle.json' with { type: 'json' };

const LAYOUT = airlinerLayout({ airline: LALE });
const wing = (side: 1 | -1): ColliderShape[] => [
  { shape: 'box', center: [side * 4.6, 3.1, -1.2], halfExtents: [2.8, 0.2, 2.7] }, { shape: 'box', center: [side * 9.9, 3.6, 0.9], halfExtents: [2.6, 0.18, 1.7] }, { shape: 'box', center: [side * 15, 4.1, 3], halfExtents: [2.6, 0.18, 1.3] },
  { shape: 'box', center: [side * 6, 2, -4.4], halfExtents: [1.15, 1.15, 1.9] },
];

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'plane', mass: 62000, thrust: 235000, wingArea: 123, wingSpan: 35.8, stallSpeedKmh: 205, topSpeedKmh: 870, pitchRate: 0.35, rollRate: 0.5, yawRate: 0.16, floats: false },
  wheels: wheelDefs(LAYOUT.wheels),
  seats: LAYOUT.seats,
  sound: { engine: 'jet', horn: 'none' },
  colliders: [
    { shape: 'box', center: [0, 3.9, -3.3], halfExtents: [1.9, 1.9, 12.6] }, { shape: 'box', center: [0, 4.6, 15.2], halfExtents: [1.1, 1.1, 5.6] },
    { shape: 'box', center: [0, 8.8, 17.6], halfExtents: [0.18, 2.9, 2.6] }, { shape: 'box', center: [0, 5.1, 16.8], halfExtents: [6.1, 0.14, 1.7] },
    ...wing(1), ...wing(-1),
  ],
  build: (b) => {
    airliner(b, { airline: LALE, registration: 'TC-LLE' });
    tulipLivery(b);
  },
};

export default def;
