import { carPhysics } from '@kit/vehicle/index.ts';
import type { VehicleDef, VehicleManifest } from '@contracts';
import { engineCover, floor, monocoque, sidePods } from './body.ts';
import { livery } from './livery.ts';
import { lamps, racingWheels, safety, suspension } from './parts.ts';
import { colliders, seats, wheels } from './plan.ts';
import manifest from './vehicle.json' with { type: 'json' };
import { frontWing, rearWing } from './wings.ts';

const m = manifest as unknown as VehicleManifest;

const def: VehicleDef = {
  ...m,
  physics: carPhysics('race', m.dimensions, {
    mass: 850, power: 735, topSpeedKmh: 352, redlineRpm: 12500, gears: [2.9, 2.3, 1.9, 1.6, 1.36, 1.17, 1.02, 0.9], maxSteerDeg: 32, grip: 2.05, drift: 0.08, brakeForce: 24000,
    downforce: 4300, suspension: { hz: 4.2, damping: 0.68, travel: 0.045 }, centreOfMass: [0, 0.27, 0.14],
  }),
  wheels, seats, colliders,
  sound: { engine: 'f1', horn: 'none' },
  build(b) {
    for (const part of [monocoque, sidePods, engineCover, floor, frontWing, rearWing, suspension, safety, lamps, racingWheels, livery]) part(b);
  },
};

export default def;
