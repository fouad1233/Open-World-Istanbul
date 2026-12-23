import type { VehicleManifest } from '@contracts';
import { metroTrain, railVehicle } from '@kit/rail/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

export default railVehicle(manifest as unknown as VehicleManifest, metroTrain(), { mass: 148000, topSpeedKmh: 80, acceleration: 1.1 }, { engine: 'train', horn: 'train' });
