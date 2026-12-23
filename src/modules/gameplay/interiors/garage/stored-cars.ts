import type { VehicleManifest } from '@contracts';

/** Plain data for the save. */
export interface StoredCar {
  id: string;
  color?: string;
  livery?: string;
  health: number;
  /** Bay it stands in. */
  bay: number;
}

/** Accepts what a save contains and drops what cannot be a car. */
export function readCars(data: unknown, bays: number): StoredCar[] {
  if (!Array.isArray(data)) return [];
  const taken = new Set<number>(), cars: StoredCar[] = [];
  for (const c of data as Array<Partial<StoredCar> | null>) {
    if (!c || typeof c.id !== 'string') continue;
    const bay = typeof c.bay === 'number' && c.bay >= 0 && c.bay < bays && !taken.has(c.bay) ? c.bay : freeBay([...taken], bays);
    if (bay < 0) break;
    taken.add(bay);
    cars.push({ id: c.id, bay, health: typeof c.health === 'number' ? Math.min(1000, Math.max(1, c.health)) : 1000, ...(typeof c.color === 'string' ? { color: c.color } : {}), ...(typeof c.livery === 'string' ? { livery: c.livery } : {}) });
  }
  return cars;
}

/** The gate is 2.8 m high and the bays are 3.2 m apart: no buses, no boats. */
export function fitsBay({ kind, dimensions: d }: Pick<VehicleManifest, 'kind' | 'dimensions'>): boolean {
  return (kind === 'car' || kind === 'bike' || kind === 'bicycle') && d.length <= 5.6 && d.width <= 2.4 && d.height <= 2.6;
}

/** Lowest empty bay, -1 = full. */
export function freeBay(taken: readonly number[], bays: number): number {
  for (let i = 0; i < bays; i++) if (!taken.includes(i)) return i;
  return -1;
}

/** Lira for making it new again: a dent costs little, a wreck the whole price. */
export function repairPrice(health: number, whole: number): number {
  return Math.ceil(((1 - Math.min(1000, Math.max(0, health)) / 1000) * whole) / 50) * 50;
}
