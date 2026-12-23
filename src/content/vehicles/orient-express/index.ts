import type { VehicleManifest } from '@contracts';
import { couple, railVehicle } from '@kit/rail/index.ts';
import { fourgon, restaurant, sleeper } from './cars.ts';
import manifest from './vehicle.json' with { type: 'json' };

const set = couple('orient-express', [fourgon, restaurant, sleeper]);

export default railVehicle(manifest as unknown as VehicleManifest, set, { mass: 156000, topSpeedKmh: 90, acceleration: 0.4 }, { engine: 'train', horn: 'train' }, 'stand');
