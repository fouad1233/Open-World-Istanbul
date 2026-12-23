import type { Vehicle } from '@contracts';
import { hash2 } from '@core/math/rng.ts';

/** Three times the real thirst, so that a petrol station matters once in a while. */
const LITRES_PER_KM = 0.24;
const IDLE_LITRES_PER_S = 0.0008;

export interface Tank {
  litres: number;
  capacity: number;
}

const tanks = new WeakMap<Vehicle, Tank>();

/** Null for everything without a tank: bicycles, electric cars, trams, aircraft (they are looked after at the hangar). */
export function tankOf(vehicle: Vehicle): Tank | null {
  const { kind, sound, dimensions } = vehicle.def;
  if ((kind !== 'car' && kind !== 'bike' && kind !== 'boat') || ['none', 'electric', 'tram', 'train'].includes(sound.engine)) return null;
  let tank = tanks.get(vehicle);
  if (!tank) {
    const capacity = kind === 'bike' ? 9 : Math.round(Math.min(400, 11 * dimensions.length));
    tanks.set(vehicle, (tank = { capacity, litres: capacity * (0.3 + 0.6 * hash2(vehicle.id, 5, 1)) }));
  }
  return tank;
}

/** Litres left after `dt` seconds at `speed` m/s; long vehicles drink more. */
export function burn(tank: Tank, speed: number, length: number, dt: number): number {
  tank.litres = Math.max(0, tank.litres - ((Math.abs(speed) * dt) / 1000) * LITRES_PER_KM * Math.max(0.35, length / 4.5) - IDLE_LITRES_PER_S * dt);
  return tank.litres;
}
