import type { WeaponDef } from '@contracts';
import '@contracts/ext/combat.ts';

/** What a computer fighter wants to do now. Pure: the same for police and gangs. */
export type Move = 'close-in' | 'hold' | 'sidestep' | 'back-off' | 'reload';

export interface Situation {
  metres: number;
  sees: boolean;
  /** Seconds since the target was last in the line of fire. */
  blind: number;
  magazine: number;
  /** 0..1 */
  health: number;
  /** Seconds spent on this spot. */
  stood: number;
  /** Metres this one likes to keep. */
  distance: number;
}

export function chooseMove(s: Situation): Move {
  if (s.magazine <= 0) return 'reload';
  if (!s.sees) return s.blind > 0.8 || s.metres > s.distance ? 'close-in' : 'hold';
  if (s.metres > s.distance * 1.6) return 'close-in';
  if (s.health < 0.35 && s.metres < s.distance) return 'back-off';
  if (s.metres < s.distance * 0.35) return 'back-off';
  return s.stood > 5 ? 'sidestep' : 'hold';
}

/** Shots of one burst and seconds until the next. Computer fighters pull the trigger more slowly than the weapon could. */
export function rhythm(def: WeaponDef): { shots: number; gap: number; pause: number } {
  const gap = Math.max(60 / def.rate, 0.1);
  if (def.kind === 'smg') return { shots: 4, gap, pause: 1.5 };
  if (def.kind === 'rifle') return def.automatic ? { shots: 3, gap: Math.max(gap, 0.13), pause: 1.6 } : { shots: 1, gap, pause: 2.8 };
  if (def.kind === 'shotgun') return { shots: 1, gap, pause: 1.7 };
  return { shots: 2, gap: Math.max(gap, 0.32), pause: 1.35 };
}

/** Computer fighters hurt the player this much of the real damage. */
export const MERCY = 0.34;

/** Average health per second that one fighter takes from a target. */
export function pressure(def: WeaponDef, chance: number): number {
  const { shots, gap, pause } = rhythm(def);
  return (def.damage * (def.pellets ? def.pellets * 0.45 : 1) * MERCY * chance * shots) / (pause + gap * (shots - 1));
}
