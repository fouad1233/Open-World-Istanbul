import type { Interactable, PlayerMode } from '@contracts';
import '@contracts/ext/interaction.ts';

/** Where the player stands and looks. Yaws in the `rotation.y` convention. */
export interface Viewer {
  x: number;
  /** Feet. */
  y: number;
  z: number;
  bodyYaw: number;
  viewYaw: number;
  mode: PlayerMode;
}

const DEFAULT_MODES: readonly PlayerMode[] = ['foot', 'swim'];
/** From the sole of the shoe: a coin one step down, a shelf over the head, but not the floor above. */
const LOWEST = -1.5, HIGHEST = 2.5;
/** What is chosen stays chosen until something else is clearly better. */
const KEEP = 0.12;
export const KEEP_REACH = 0.25;
/** Cosine of about 70 degrees to either side. */
const IN_FRONT = 0.35;

/**
 * How well one thing suits as the next use: -1 = out of the question, otherwise 0..1 plus the bonus for the current
 * choice. Priorities are compared before this number.
 */
export function rate(item: Interactable, v: Viewer, isCurrent: boolean): number {
  const p = item.position, dy = p.y - v.y;
  if (dy < LOWEST || dy > HIGHEST) return -1;
  const dx = p.x - v.x, dz = p.z - v.z, reach = item.radius + (isCurrent ? KEEP_REACH : 0);
  const d2 = dx * dx + dz * dz;
  if (d2 > reach * reach || !(item.modes ?? DEFAULT_MODES).includes(v.mode)) return -1;
  const d = Math.sqrt(d2);
  let view = 1;
  // Standing right on top of it, every direction is "in front".
  if (d > 0.4) {
    view = (-Math.sin(v.viewYaw) * dx - Math.cos(v.viewYaw) * dz) / d;
    if (item.facing) {
      const body = (-Math.sin(v.bodyYaw) * dx - Math.cos(v.bodyYaw) * dz) / d;
      if (Math.max(view, body) < IN_FRONT) return -1;
    }
  }
  return 0.5 * Math.max(0, 1 - d / 3) + 0.25 * (view + 1) + (isCurrent ? KEEP : 0);
}

/** The best of the candidates, or null. `enabled` is only asked for things in reach. */
export function choose(candidates: readonly Interactable[], count: number, v: Viewer, current: Interactable | null): Interactable | null {
  let best: Interactable | null = null, bestRate = 0, bestPriority = -Infinity;
  for (let i = 0; i < count; i++) {
    const item = candidates[i]!, priority = item.priority ?? 0;
    if (priority < bestPriority) continue;
    const r = rate(item, v, item === current);
    if (r < 0 || (priority === bestPriority && r <= bestRate)) continue;
    if (item.enabled && !item.enabled()) continue;
    best = item;
    bestRate = r;
    bestPriority = priority;
  }
  return best;
}
