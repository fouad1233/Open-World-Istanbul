/** Who lives where. The same place always has the same animals: everything hangs on the number of the cell. */
import { hash2, SeededRng } from '@core';
import type { AnimalKind } from '@contracts/ext/animals.ts';

/** Metres. */
export const CELL = 40;
/** Radius in which cells are filled, per kind; they are emptied a quarter farther out. */
export const RANGE = { street: 95, birds: 165, flock: 150 } as const;

export type Density = { cats?: number; dogs?: number; gulls?: number; pigeons?: number };

/** Heads within about 100 m of the player in an ordinary street: what `life.animals` of a district is measured against. */
const USUAL = { cats: 14, dogs: 4, gulls: 8, pigeons: 25 } as const;

/** Head counts of a district manifest as multipliers of the ordinary street; what it leaves out stays ordinary. */
export function densityOf(heads: Density | undefined): Density {
  const density: Density = {};
  for (const k of Object.keys(USUAL) as Array<keyof Density>) if (heads?.[k] !== undefined) density[k] = Math.min(3, Math.max(0, heads[k] / USUAL[k]));
  return density;
}

/** What the map knows about a place. */
export interface Terrain {
  ground(x: number, z: number): string;
  walk(x: number, z: number): number;
  water(x: number, z: number): boolean;
  /** Multipliers of the district; 1 = like everywhere. */
  density(x: number, z: number): Density;
}

export interface Resident { species: AnimalKind; x: number; z: number; seed: number }
export interface CellPlan { street: Resident[]; birds: Resident[]; /** Pigeons, all of one flock. */ flock: { x: number; z: number; count: number; spread: number; seed: number } | null }

/** Squares everybody knows for their pigeons: latitude, longitude, birds, radius. */
export const SQUARES: ReadonlyArray<{ name: string; at: readonly [number, number]; birds: number; spread: number }> = [
  { name: 'Eminönü', at: [41.01715, 28.97105], birds: 150, spread: 12 },
  { name: 'Beyazıt', at: [41.01065, 28.96425], birds: 130, spread: 12 },
  { name: 'Taksim', at: [41.03695, 28.98515], birds: 120, spread: 12 },
  { name: 'Sultanahmet', at: [41.00655, 28.97665], birds: 60, spread: 11 },
  { name: 'Ortaköy', at: [41.04735, 29.02665], birds: 70, spread: 8 },
  { name: 'Eyüpsultan', at: [41.0478, 28.9342], birds: 90, spread: 9 },
  { name: 'Kadıköy', at: [40.9919, 29.0237], birds: 70, spread: 10 },
  { name: 'Üsküdar', at: [41.02665, 29.0153], birds: 70, spread: 10 },
];

const OPEN = new Set(['plaza', 'pier', 'quay', 'park', 'grass', 'sidewalk', 'path', 'playground']);

export function planCell(cx: number, cz: number, t: Terrain): CellPlan {
  const rng = new SeededRng(Math.floor(hash2(cx, cz, 7741) * 2 ** 31)), x0 = cx * CELL, z0 = cz * CELL;
  const plan: CellPlan = { street: [], birds: [], flock: null }, density = t.density(x0 + CELL / 2, z0 + CELL / 2);
  const spot = (least: number): { x: number; z: number } | null => {
    for (let i = 0; i < 7; i++) {
      const x = x0 + rng.next() * CELL, z = z0 + rng.next() * CELL;
      if (!t.water(x, z) && t.walk(x, z) >= least) return { x, z };
    }
    return null;
  };
  const some = (mean: number): number => Math.floor(mean + rng.next());
  const put = (list: Resident[], species: AnimalKind, at: { x: number; z: number } | null): void => {
    if (at) list.push({ species, ...at, seed: rng.int(1, 2 ** 30) });
  };

  // Cats come in households: where one lives, a second is not far.
  for (let n = some(0.95 * (density.cats ?? 1)); n > 0; n--) {
    const at = spot(0.25);
    put(plan.street, 'cat', at);
    if (at && rng.chance(0.25)) {
      const near = { x: at.x + rng.range(-1.6, 1.6), z: at.z + rng.range(-1.6, 1.6) };
      if (t.walk(near.x, near.z) >= 0.25 && !t.water(near.x, near.z)) put(plan.street, 'cat', near);
    }
  }
  for (let n = some(0.3 * (density.dogs ?? 1)); n > 0; n--) put(plan.street, 'dog', spot(0.6));

  // Gulls belong to the water, one here and there to every roof of the city.
  let wet = 0;
  for (const [dx, dz] of [[20, 20], [-40, 20], [80, 20], [20, -40], [20, 80], [-100, 20], [140, 20], [20, -100], [20, 140]] as const) if (t.water(x0 + dx, z0 + dz)) wet++;
  const shore = wet === 0 ? 0.1 : wet >= 9 ? 0.3 : 0.95;
  for (let n = some(shore * (density.gulls ?? 1)); n > 0; n--) put(plan.birds, 'gull', { x: x0 + rng.next() * CELL, z: z0 + rng.next() * CELL });
  if (wet < 6) for (let n = some(0.16); n > 0; n--) put(plan.birds, 'crow', { x: x0 + rng.next() * CELL, z: z0 + rng.next() * CELL });

  // A flock wants an open place around it.
  let best = 0, bx = 0, bz = 0;
  for (let i = 0; i < 4; i++) {
    const x = x0 + (0.15 + 0.7 * rng.next()) * CELL, z = z0 + (0.15 + 0.7 * rng.next()) * CELL;
    let open = 0;
    for (const [dx, dz] of [[0, 0], [6, 0], [-6, 0], [0, 6], [0, -6]] as const) open += t.ground(x + dx, z + dz) === 'plaza' ? 1 : OPEN.has(t.ground(x + dx, z + dz)) ? 0.45 : 0;
    if (open > best) [best, bx, bz] = [open, x, z];
  }
  const love = density.pigeons ?? 1;
  if (best > 1.7 && rng.chance((best > 4 ? 0.34 : 0.13) * love)) {
    const count = Math.round((best > 4 ? rng.range(22, 55) : rng.range(6, 18)) * Math.min(1.6, love));
    plan.flock = { x: bx, z: bz, count, spread: 1.6 + Math.sqrt(count) * 0.75, seed: rng.int(1, 2 ** 30) };
  }
  return plan;
}
