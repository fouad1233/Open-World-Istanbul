/**
 * What hides behind the city: seen from the street, hundreds of thousands of far houses stand behind the next ones. The horizon
 * is the steepest line of sight (tangent) that is still blocked, for each of 360 directions. Tiles are handed over from near to far.
 */
import type { FarData } from '@contracts';

const SECTORS = 360;
/** Half the side of a tile, and the circle around it. */
const HALF = 256, ROUND = 362;
/** A line of sight that crosses a tile with this share of its ground built on hits several houses; only a straight street lets it through. */
const DENSE = 0.25;
/** Close by the horizon is taken from squares of 128 m: the houses across the street hide more than the average of a tile on a slope. */
export const CELLS = 4, CELL = (HALF * 2) / CELLS;
/** Numbers per tile in `closedRoofs`: the tile as a whole, then its squares row by row. */
export const ROOFS = 1 + CELLS * CELLS;

export class Horizon {
  readonly #slope = new Float32Array(SECTORS);
  #y = 0;

  reset(eyeY: number): void {
    this.#slope.fill(-1);
    this.#y = eyeY;
  }

  /** `dx`, `dz` from the eye to the middle of a tile whose highest point is `top`. */
  hides(dx: number, dz: number, top: number): boolean {
    const d = Math.hypot(dx, dz);
    if (d < ROUND * 2) return false;
    const rise = top - this.#y, slope = rise / (rise > 0 ? d - ROUND : d + ROUND);
    return this.#each(dx, dz, Math.asin(ROUND / d), (i) => this.#slope[i]! > slope);
  }

  /** The houses of a square with this half side block everything below `roofs`; one without a closed row of them has -Infinity. */
  raise(dx: number, dz: number, roofs: number, half = HALF): void {
    const d = Math.hypot(dx, dz);
    // The own block and the street in front of the eye are open.
    if (roofs === -Infinity || d < half + 60) return;
    const rise = roofs - this.#y, slope = rise / (rise > 0 ? d + half : d - half);
    this.#each(dx, dz, Math.atan(half / d), (i) => {
      if (this.#slope[i]! < slope) this.#slope[i] = slope;
      return true;
    });
  }

  #each(dx: number, dz: number, half: number, fn: (sector: number) => boolean): boolean {
    const per = SECTORS / (Math.PI * 2), a = Math.atan2(dz, dx);
    for (let i = Math.floor((a - half) * per), end = Math.ceil((a + half) * per); i < end; i++) if (!fn(((i % SECTORS) + SECTORS) % SECTORS)) return false;
    return true;
  }
}

/** Heights that a quarter of the houses stay below, or -Infinity where the ground is mostly open: `ROOFS` numbers for a tile whose corner is at x0, z0. */
export function closedRoofs(b: Pick<FarData['buildings'], 'start' | 'xz' | 'width' | 'depth' | 'y' | 'height'>, tile: number, x0: number, z0: number): number[] {
  const all = Array.from({ length: ROOFS }, () => ({ area: 0, tops: [] as number[] })), square = (v: number): number => Math.min(CELLS - 1, Math.max(0, Math.floor(v / CELL)));
  for (let i = b.start[tile]!; i < b.start[tile + 1]!; i++) {
    if (b.height[i]! < 3) continue;
    for (const c of [all[0]!, all[1 + square(b.xz[i * 2]! - x0) + square(b.xz[i * 2 + 1]! - z0) * CELLS]!]) {
      c.area += b.width[i]! * b.depth[i]!;
      c.tops.push(b.y[i]! + b.height[i]!);
    }
  }
  return all.map(({ area, tops }, i) => (area < DENSE * (i ? CELL : HALF * 2) ** 2 ? -Infinity : tops.sort((p, q) => p - q)[Math.floor(tops.length / 4)]!));
}
