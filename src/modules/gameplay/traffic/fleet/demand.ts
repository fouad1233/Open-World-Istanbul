import { clamp } from '@core';
import type { Arc } from '../net/net.ts';

/** Vehicles per kilometre of lane at full traffic, by rank of the road. */
const PER_KM = [0, 1.5, 2, 6, 6, 16, 22, 26, 24, 24];
/** How full the streets are by the hour, 1 = an ordinary busy afternoon. */
const HOURS = [0.32, 0.2, 0.13, 0.09, 0.09, 0.14, 0.4, 0.85, 1.15, 1, 0.82, 0.82, 0.88, 0.88, 0.88, 0.95, 1.08, 1.25, 1.35, 1.2, 0.95, 0.78, 0.62, 0.46];

export function rush(hour: number): number {
  const h = ((hour % 24) + 24) % 24, i = Math.floor(h), t = h - i;
  return HOURS[i] + (HOURS[(i + 1) % 24] - HOURS[i]) * t;
}

/** Vehicles that belong on one arc. `life` = traffic of the district, `setting` = the player's slider. */
export function vehiclesOn(arc: Arc, length: number, hour: number, life: number, setting: number): number {
  const now = rush(hour), jam = arc.edge.bridge && arc.rank >= 7 ? clamp(now, 1, 1.35) ** 1.6 : 1;
  return (length / 1000) * arc.lanes * PER_KM[arc.rank] * now * jam * life * setting;
}
