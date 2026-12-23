/** Who listens to what. Pure rules, the same car always has the same taste. */
import type { Vehicle, VehicleClass, VehicleKind } from '@contracts';
import { hash2 } from '@core/math/rng.ts';

const DEAF_KINDS = new Set<VehicleKind>(['bicycle', 'rail']);
const DEAF_CLASSES = new Set<VehicleClass>(['bicycle', 'scooter', 'motorcycle', 'race', 'ferry', 'ship', 'jetski', 'airliner', 'tram', 'metro', 'train', 'funicular']);

export function hasRadio(v: Pick<Vehicle, 'def'>): boolean {
  return !DEAF_KINDS.has(v.def.kind) && !DEAF_CLASSES.has(v.def.class);
}

/** Station that plays when somebody gets in for the first time; `null` for the few who like it quiet. */
export function defaultStation(vehicle: number, stations: readonly string[]): string | null {
  if (!stations.length || hash2(vehicle, 11) < 0.12) return null;
  return stations[Math.floor(hash2(vehicle, 12) * stations.length)]!;
}

/** Loud enough to be heard from the pavement. */
export const playsLoud = (vehicle: number): boolean => hash2(vehicle, 13) < 0.3;

/** Kinds of place that leave a radio on for the street, and their share. */
export const SHOP_TYPES = ['amenity.cafe', 'amenity.fast_food', 'amenity.restaurant', 'amenity.bar', 'shop.hairdresser', 'shop.car_repair', 'shop.clothes', 'shop.convenience', 'shop.greengrocer'];
export const shopPlays = (poi: number, hour: number): boolean => hash2(poi, 21) < 0.35 && hour >= 8.5 && hour < 23;

/** Position in a circle of stations with "off" at the end. */
export function step(stations: readonly string[], current: string | null, by: 1 | -1): string | null {
  const ring: Array<string | null> = [...stations, null];
  const i = ring.indexOf(current);
  return ring[(i + by + ring.length) % ring.length]!;
}
