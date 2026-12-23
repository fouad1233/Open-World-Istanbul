import type { VehicleManifest } from '@contracts';
import { couple, railVehicle, type RailSet } from '@kit/rail/index.ts';
import { halfUnit } from './car.ts';
import manifest from './vehicle.json' with { type: 'json' };

/** Two articulated units back to back and nose to tail: four half units, the cabs at both ends of each unit. */
function pair(): RailSet {
  const a = halfUnit(true), b = halfUnit(false);
  return couple('tram-t4', [a, { car: b, turned: true }, a, { car: b, turned: true }]);
}

export default railVehicle(manifest as unknown as VehicleManifest, pair(), { mass: 78000, topSpeedKmh: 70, acceleration: 1 }, { engine: 'tram', horn: 'tram' });
