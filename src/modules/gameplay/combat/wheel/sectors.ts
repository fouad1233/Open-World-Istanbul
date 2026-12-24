import type { WeaponDef } from '@contracts';

/** Clockwise from the top. `fists` = empty hands. */
export const SLOTS = ['fists', 'melee', 'pistol', 'smg', 'shotgun', 'rifle', 'launcher', 'thrown'] as const satisfies ReadonlyArray<WeaponDef['kind'] | 'fists'>;
const PART = (Math.PI * 2) / SLOTS.length;

/** Slot in a direction: x to the right, y up. -1 inside the dead middle. */
export function slotAt(x: number, y: number, dead = 0.3): number {
  if (Math.hypot(x, y) < dead) return -1;
  return Math.round((Math.atan2(x, y) + Math.PI * 2) / PART) % SLOTS.length;
}

/** Ring segment as an SVG path around 0, 0. */
export function ringPath(slot: number, inner: number, outer: number, gap = 0.018): string {
  const a = slot * PART - PART / 2 + gap, b = slot * PART + PART / 2 - gap, at = (r: number, w: number): string => `${(Math.sin(w) * r).toFixed(2)} ${(-Math.cos(w) * r).toFixed(2)}`;
  return `M${at(outer, a)}A${outer} ${outer} 0 0 1 ${at(outer, b)}L${at(inner, b)}A${inner} ${inner} 0 0 0 ${at(inner, a)}Z`;
}

export const middleOf = (slot: number, r: number): [number, number] => [Math.sin(slot * PART) * r, -Math.cos(slot * PART) * r];
