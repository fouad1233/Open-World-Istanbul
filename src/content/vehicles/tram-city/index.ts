import type { VehicleManifest } from '@contracts';
import { cityTram, railVehicle } from '@kit/rail/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

export default railVehicle(manifest as unknown as VehicleManifest, cityTram(), { mass: 41000, topSpeedKmh: 60, acceleration: 1.2 }, { engine: 'tram', horn: 'tram' });
