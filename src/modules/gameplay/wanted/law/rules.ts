import type { CrimeKind } from '@contracts/ext/wanted.ts';

/** All numbers of the police. Index = stars, 0..5. */

/** Heat at which a star lights up. */
export const STARS = [0, 10, 35, 90, 180, 320] as const;

/** `again`: seconds in which the same thing at the same place still counts as one. */
export const CRIMES: Readonly<Record<CrimeKind, { heat: number; again: number }>> = {
  reckless: { heat: 6, again: 6 },
  assault: { heat: 11, again: 8 },
  theft: { heat: 12, again: 10 },
  weapon: { heat: 15, again: 14 },
  murder: { heat: 38, again: 0 },
  'police-attack': { heat: 36, again: 5 },
  explosion: { heat: 48, again: 3 },
};

/** Seconds without a sighting until they give up. */
export const ESCAPE = [0, 14, 24, 36, 48, 60] as const;
/** Metres of the search area when it has grown to its full size. */
export const AREA = [0, 80, 120, 170, 230, 290] as const;
/** Seconds after the last glance before the police admit that they lost the player. */
export const GRACE = 2.5;

/** Until the first unit is there passers-by tell every few seconds where the player went, for half a minute. */
export const TIP = 4, TIPS = 30;

export type UnitKind = 'officer' | 'car' | 'bike' | 'armoured' | 'cannon' | 'block' | 'helicopter' | 'boat';
export type Force = Partial<Record<UnitKind, number>>;

/** Who is on the street at the same time. */
export const FORCE: readonly Force[] = [
  {},
  { officer: 2, car: 1 },
  { officer: 2, car: 2, bike: 1 },
  { officer: 2, car: 3, bike: 1, block: 1 },
  { officer: 2, car: 2, armoured: 2, block: 1, helicopter: 1 },
  { officer: 2, car: 2, armoured: 3, cannon: 1, block: 2, helicopter: 1 },
];
/** On the water nothing else can follow. */
export const FLEET: readonly number[] = [0, 1, 1, 2, 2, 3];
/** Seconds between two units that answer the call. */
export const RESPONSE = [0, 7, 5.5, 4.5, 3.5, 3] as const;
/** Metres per second a pursuing driver dares. */
export const PACE = [0, 25, 32, 38, 43, 47] as const;

/** Metres an eye reaches by day. */
export const SIGHT = { officer: 42, car: 72, helicopter: 150, boat: 150 } as const;
/** Metres around the spot of the searchlight in which a searching helicopter finds somebody. One can dodge it. */
export const BEAM = 20;

/** Seconds a hand on the shoulder needs; longer than a breath, so one can still run. */
export const GRAB = 2;
/** Seconds to pull somebody out of a standing car. */
export const DRAG = 2.2;
/** The helicopter runs low on fuel, comes back later: every chase has a quiet moment. */
export const HOVER = 70, REFUEL = 60;

export const fineFor = (level: number, money: number): number => Math.min(Math.max(0, Math.floor(money)), level * 750);
export const bribeFor = (level: number): number => 600 * level * level;
export const starsFor = (heat: number): number => {
  let n = 0;
  while (n < 5 && heat >= STARS[n + 1]!) n++;
  return n;
};
