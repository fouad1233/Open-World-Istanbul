import type { VehicleManifest } from '@contracts';
import { commuterTrain, railVehicle } from '@kit/rail/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

export default railVehicle(manifest as unknown as VehicleManifest, commuterTrain(), { mass: 205000, topSpeedKmh: 105, acceleration: 0.9 }, { engine: 'train', horn: 'train' });
