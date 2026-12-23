import type { DamageInfo } from '@contracts';

export const FULL = 1000;
export const SMOKES = 400;
export const BURNS = 150;
/** Seconds from the first flame to the explosion: time to brake, get out and run. */
export const FUSE = 8;

/** Bodywork forgives changes of speed up to this (m/s): parking bumps. */
const SOFT = 1.5;

/** Health lost when a hit changes the speed by `dv` m/s: 20 km/h into a wall is a dent, 100 km/h leaves a smoking wreck that still rolls. */
export const crashLoss = (dv: number): number => (dv <= SOFT ? 0 : 4 * (dv - SOFT) ** 1.6);

/** What people hurt by with 100 points of health do to a machine with 1000. */
const SHARE: Record<DamageInfo['type'], number> = { bullet: 1.6, melee: 0.6, explosion: 7, fire: 6, collision: 1, fall: 1, drown: 0 };

/** Health of a vehicle lost by a shot, a blow or a blast. Big ones shrug off bullets. */
export const damageLoss = (info: DamageInfo, mass: number): number => info.amount * SHARE[info.type] * Math.min(1.4, (1500 / Math.max(mass, 200)) ** 0.5);

/** Harm to a person or animal for a vehicle that touches them at `speed` m/s: a knock at walking pace, deadly from about 45 km/h. */
export const runOverHarm = (speed: number): number => (speed < 2.5 ? 0 : 3.2 * (speed - 2.5) ** 1.5);

/** Harm to the people inside for a hit that changes the speed by `dv` m/s. Steel protects, a motorcycle does not. */
export const ridersHarm = (dv: number, open: boolean): number => (open ? Math.max(0, dv - 5) * 3.5 : Math.max(0, dv - 11) * 2.2);

/** Hits harder than this (m/s) throw a rider off a two-wheeler. */
export const THROWN = 6;

/** Health after `dt` seconds of burning. It falls to nothing within `FUSE` seconds, whatever was left. */
export const burn = (health: number, dt: number): number => Math.max(0, health - (BURNS / FUSE) * dt);
