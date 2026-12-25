/** Which level of detail stands where. Distances count from the edge of the landmark, not from its middle. */
import type { Lod, QualityLevel } from '@contracts';

export interface Reach {
  /** Metres up to which LOD 0 and LOD 1 are used. */
  near: number;
  mid: number;
}

/** A mosque keeps its LOD 1 up to 900 m; a fountain is a few pixels long before that and changes earlier. */
export function reachOf(radius: number, height: number): Reach {
  const size = Math.hypot(radius, height / 2);
  // LOD 0 from about a third of the screen height on, at a field of view of 60 degrees.
  return { near: Math.min(150, Math.max(60, height * 2.6)), mid: Math.min(900, Math.max(200, size * 16)) };
}

/** The level in use stays a little longer than it would be chosen, so nobody sees it flicker on a border. */
const HOLD = 1.15;

export function levelFor(distance: number, reach: Reach, current: Lod, scale = 1): Lod {
  const hold = (level: Lod): number => (current <= level ? HOLD : 1) * scale;
  return distance < reach.near * hold(0) ? 0 : distance < reach.mid * hold(1) ? 1 : 2;
}

export const DETAIL: Record<QualityLevel, number> = { low: 0.4, medium: 0.65, high: 1, ultra: 1.3 };
/** Triangles of all silhouettes together. */
export const SKYLINE_BUDGET: Record<QualityLevel, number> = { low: 40_000, medium: 70_000, high: 110_000, ultra: 150_000 };
/** Farther than this the air is never clear enough. */
export const HORIZON = 25_000;
/** Size divided by distance: one pixel is about 0.001. Smaller than the first is not drawn, larger than the second is drawn in full. */
export const VISIBLE = 0.004;
export const FULL = 0.045;

/** How large it looks: size divided by distance. */
export function apparentSize(distance: number, radius: number, height: number): number {
  return Math.max(height, radius) / Math.max(1, distance);
}

export interface SkylineCandidate {
  /** See `apparentSize`. */
  size: number;
  full: number;
  coarse: number;
  /** Drawn in full right now; stays so a little longer. */
  isFull?: boolean;
}

/** Fills the triangle budget: everybody gets the coarse shape first, then the largest ones the full one. Result: `full`, `coarse` or nothing per candidate. */
export function chooseSkyline(candidates: readonly SkylineCandidate[], budget: number): Array<'full' | 'coarse' | null> {
  const out = new Array<'full' | 'coarse' | null>(candidates.length).fill(null);
  const order = candidates.map((_, i) => i).filter((i) => candidates[i]!.size >= VISIBLE).sort((a, b) => candidates[b]!.size - candidates[a]!.size);
  let left = budget;
  for (const i of order) {
    if (candidates[i]!.coarse > left) break;
    left -= candidates[i]!.coarse;
    out[i] = 'coarse';
  }
  for (const i of order) {
    const { size, full, coarse, isFull } = candidates[i]!;
    if (size < FULL * 0.8 || !out[i]) break;
    if (size < FULL && !isFull) continue;
    if (full - coarse > left) continue;
    left -= full - coarse;
    out[i] = 'full';
  }
  return out;
}
