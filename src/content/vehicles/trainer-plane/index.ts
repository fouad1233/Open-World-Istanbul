import type { VehicleDef } from '@contracts';
import { highWingTrainer, TRAINER_SEATS, TRAINER_WHEELS, wheelDefs, type TrainerOptions } from '@kit/aircraft/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** `school` sweeping bands, `club` straight lines and a glass cockpit, `plain` white. */
const LIVERIES: Readonly<Record<string, TrainerOptions>> = {
  school: { registration: 'TC-CRK' },
  club: { registration: 'TC-YLK', scheme: 'line', panel: 'glass', seats: 'leather#8a5a3a' },
  plain: { registration: 'TC-UCR', scheme: 'none', pants: false, panel: 'mixed' },
};

const def: VehicleDef = {
  ...(manifest as Omit<VehicleDef, 'physics' | 'wheels' | 'seats' | 'sound' | 'build'>),
  physics: { type: 'plane', mass: 1050, thrust: 2700, wingArea: 16.2, wingSpan: 11, stallSpeedKmh: 85, topSpeedKmh: 230, pitchRate: 0.9, rollRate: 1.3, yawRate: 0.5, floats: false },
  wheels: wheelDefs(TRAINER_WHEELS),
  seats: TRAINER_SEATS,
  sound: { engine: 'propeller', horn: 'none' },
  colliders: [
    { shape: 'box', center: [0, 1.46, -2.05], halfExtents: [0.55, 0.68, 1.75] },
    { shape: 'box', center: [0, 1.4, 1.65], halfExtents: [0.3, 0.35, 2.0] },
    { shape: 'box', center: [0, 2.28, -1.45], halfExtents: [5.5, 0.09, 0.7] },
    { shape: 'box', center: [0, 1.52, 3.3], halfExtents: [1.7, 0.05, 0.5] },
    { shape: 'box', center: [0, 2.2, 3.3], halfExtents: [0.05, 0.5, 0.6] },
  ],
  build: (b, { livery }) => highWingTrainer(b, LIVERIES[livery ?? 'school'] ?? LIVERIES['school']),
};

export default def;
