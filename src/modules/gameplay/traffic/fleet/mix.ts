import type { Rng, VehicleClass, VehicleManifest, Weighted } from '@contracts';
import type { Arc } from '../net/net.ts';

/** City-wide taste on top of `traffic` of the catalogue: yellow cabs and couriers are everywhere. */
const TASTE: Partial<Record<VehicleClass, number>> = { taxi: 3.2, scooter: 1.8, motorcycle: 1.5, minibus: 1.6, bus: 1.6, truck: 1, super: 0.6, sports: 0.8 };
const DEAR = new Set<VehicleClass>(['super', 'sports', 'cabrio', 'coupe']);

export interface Ground {
  /** Vehicle id or class weights of the district. */
  vehicles?: Weighted;
  /** 0 = ordinary, 1 = Bebek. */
  wealth: number;
  industry: boolean;
  hour: number;
}

/** Weight of one vehicle on this road. */
export function weightOf(v: VehicleManifest, arc: Arc, ground: Ground): number {
  if (!v.traffic || (v.kind !== 'car' && v.kind !== 'bike')) return 0;
  const { rank } = arc, big = v.dimensions.length > 7;
  if (big && (rank < 5 || arc.laneWidth < 2.9)) return 0;
  // Articulated buses belong on the big roads.
  if (v.dimensions.length > 15 && rank < 8) return 0;
  // What a district says replaces the taste of the city: both together would leave nothing but taxis.
  let w = v.traffic * (ground.vehicles?.[v.id] ?? ground.vehicles?.[v.class] ?? TASTE[v.class] ?? 1);
  if (v.class === 'minibus' && v.tags?.includes('public-transport')) w *= rank >= 4 && rank <= 7 ? 1.6 : rank > 7 ? 0.5 : 0.1;
  if (v.class === 'bus') w *= ground.hour < 5.5 && ground.hour > 1 ? 0.1 : 1;
  if (v.class === 'truck' || v.class === 'van' || v.class === 'pickup') w *= ground.industry ? 5 : 1;
  if (v.kind === 'bike') w *= rank >= 8 ? 0.35 : 1;
  if (v.class === 'taxi') w *= rank >= 8 ? 0.6 : ground.hour < 5 ? 2.2 : 1;
  if (DEAR.has(v.class) || v.price > 4_000_000) w *= big ? 1 : 1 + ground.wealth * 14;
  if (v.tags?.includes('classic')) w *= 1 - ground.wealth * 0.7;
  return w;
}

export function pickVehicle(list: Iterable<VehicleManifest>, arc: Arc, ground: Ground, rng: Rng): VehicleManifest | null {
  let sum = 0, choice: VehicleManifest | null = null;
  for (const v of list) {
    const w = weightOf(v, arc, ground);
    if (w <= 0) continue;
    sum += w;
    // One pass: every entry replaces the choice with its share of the sum so far.
    if (rng.next() * sum < w) choice = v;
  }
  return choice;
}
