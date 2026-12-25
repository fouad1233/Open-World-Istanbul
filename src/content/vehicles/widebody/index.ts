import type { ColliderShape, VehicleDef } from '@contracts';
import { airliner, airlinerLayout, wheelDefs } from '@kit/aircraft/index.ts';
import { OPTIONS, phoenixLivery } from './livery.ts';
import manifest from './vehicle.json' with { type: 'json' };

const LAYOUT = airlinerLayout(OPTIONS);
const wing = (side: 1 | -1): ColliderShape[] => [
  { shape: 'box', center: [side * 7.5, 4.1, -2.2], halfExtents: [4.7, 0.3, 4.4] }, { shape: 'box', center: [side * 16.5, 4.9, 1.5], halfExtents: [4.4, 0.25, 2.6] }, { shape: 'box', center: [side * 25.4, 5.7, 5.2], halfExtents: [4.6, 0.22, 2.1] },
  { shape: 'box', center: [side * 10.1, 2.7, -7], halfExtents: [1.6, 1.6, 2.7] },
];

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'plane', mass: 190000, thrust: 640000, wingArea: 370, wingSpan: 60.3, stallSpeedKmh: 225, topSpeedKmh: 910, pitchRate: 0.25, rollRate: 0.32, yawRate: 0.11, floats: false },
  wheels: wheelDefs(LAYOUT.wheels),
  seats: LAYOUT.seats,
  sound: { engine: 'jet', horn: 'none' },
  colliders: [
    { shape: 'box', center: [0, 5.15, -5.4], halfExtents: [2.7, 2.7, 23] }, { shape: 'box', center: [0, 6.1, 26.2], halfExtents: [1.6, 1.6, 7.8] },
    { shape: 'box', center: [0, 12.1, 28.6], halfExtents: [0.25, 4.1, 3.6] }, { shape: 'box', center: [0, 6.9, 27.6], halfExtents: [10.3, 0.2, 2.6] },
    ...wing(1), ...wing(-1),
  ],
  build: (b) => {
    airliner(b, OPTIONS);
    phoenixLivery(b);
  },
};

export default def;
