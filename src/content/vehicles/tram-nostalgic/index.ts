import type { VehicleManifest } from '@contracts';
import { nostalgicTram, railVehicle } from '@kit/rail/index.ts';
import manifest from './vehicle.json' with { type: 'json' };

export default railVehicle(manifest as unknown as VehicleManifest, nostalgicTram(), { mass: 11800, topSpeedKmh: 25, acceleration: 0.7 }, { engine: 'tram', horn: 'tram' }, 'stand');
