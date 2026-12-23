/** Chooses the squares of the far terrain: small near the camera, large at the horizon, none where a tile is loaded. */
import { TILE_SIZE } from '@kit/world/index.ts';

export interface FarView {
  x: number;
  z: number;
  /** Metres above the ground. */
  altitude: number;
  /** Nothing is drawn beyond. */
  radius: number;
}

/** A square is split while the camera is closer than this many of its sides. */
const DETAIL = 2.2;
/** Side of the largest square in tiles, a power of two. */
export const ROOT = 16;

/**
 * Writes `[x, z, side]` in tiles for every square to `out` and returns their number. `loaded` tells whether a tile
 * draws its own ground; `count` how many of a square's tiles do, so whole squares are skipped or kept in one step.
 */
export function choosePatches(view: FarView, area: { x0: number; z0: number; x1: number; z1: number }, count: (tx: number, tz: number, side: number) => number, out: Float32Array): number {
  let n = 0;
  const visit = (tx: number, tz: number, side: number): void => {
    const s = side * TILE_SIZE;
    const dx = Math.max(tx * TILE_SIZE - view.x, 0, view.x - tx * TILE_SIZE - s), dz = Math.max(tz * TILE_SIZE - view.z, 0, view.z - tz * TILE_SIZE - s);
    const flat = Math.hypot(dx, dz);
    if (flat > view.radius) return;
    const taken = count(tx, tz, side);
    if (taken === side * side) return;
    if (side > 1 && (taken > 0 || Math.hypot(flat, view.altitude) < DETAIL * s)) {
      const half = side / 2;
      visit(tx, tz, half);
      visit(tx + half, tz, half);
      visit(tx, tz + half, half);
      visit(tx + half, tz + half, half);
      return;
    }
    if ((n + 1) * 3 > out.length) return;
    out[n * 3] = tx;
    out[n * 3 + 1] = tz;
    out[n * 3 + 2] = side;
    n++;
  };
  for (let tz = Math.floor(area.z0 / ROOT) * ROOT; tz < area.z1; tz += ROOT) for (let tx = Math.floor(area.x0 / ROOT) * ROOT; tx < area.x1; tx += ROOT) visit(tx, tz, ROOT);
  return n;
}
