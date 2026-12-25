import type { TileData } from '@contracts';
import { BARRIER_KINDS, GROUND, groundIndex, sampleHeight, TILE_SIZE } from '@kit/world/index.ts';

/** `EDGE_KINDS[i]` belongs to number i in the output. */
export const EDGE_KINDS = ['quay', 'steps', 'wall', 'rail'] as const;
/** Numbers per seat: x, y, z (tile-local, y absolute), yaw, index in `EDGE_KINDS`. */
export const EDGE_STRIDE = 5;

/** Metres from the last dry square metre back to the seat, and how high above the sea a quay is at least. */
const QUAY_INSET = 0.5, QUAY_LOWEST = 0.3;
const QUAY_SPACING = 3, STEP_SPACING = 4, WALL_SPACING = 2.6, RAIL_SPACING = 4;
/** Metres: high enough to sit on, low enough to get up. */
const WALL_LOW = 0.32, WALL_HIGH = 0.85, RAIL_LOW = 0.8, RAIL_HIGH = 1.3;
/** Metres between the feet and the railing somebody leans on. */
const RAIL_DISTANCE = 0.42;

/**
 * Places to sit that nobody has put there: the rim of quays and piers, stairs, low walls; and railings to lean on.
 * Read from the map alone. The rim is known to about a metre; `findRim` corrects it when somebody sits down.
 */
export function edgeSeats(tile: Pick<TileData, 'ground' | 'heights' | 'barriers'>): Float32Array {
  const out: number[] = [];
  const { ground, heights } = tile, N = TILE_SIZE;
  const water = new Set([groundIndex('sea'), groundIndex('water')]), steps = groundIndex('steps');
  const wet = GROUND.map((_, i) => water.has(i));
  // Made for people and paved: nobody hangs their legs from a lawn into a pond.
  const paved = GROUND.map((g) => g.walk >= 0.9 && g.surface !== 'grass' && g.surface !== 'sand');
  const y = (x: number, z: number): number => sampleHeight(heights, x, z);
  const push = (x: number, h: number, z: number, yaw: number, kind: number): void => void out.push(x, h, z, yaw, kind);

  for (let j = 3; j < N - 3; j++) {
    for (let i = 3; i < N - 3; i++) {
      const g = ground[j * N + i]!;
      if (paved[g] && (i + j * 2) % QUAY_SPACING === 0) {
        const at = j * N + i;
        if (wet[ground[at - 1]!] || wet[ground[at + 1]!] || wet[ground[at - N]!] || wet[ground[at + N]!]) {
          // The middle of the water around gives a smooth direction on slanting quays too.
          let dx = 0, dz = 0;
          for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) if (wet[ground[(j + b) * N + i + a]!]) (dx += a), (dz += b);
          const l = Math.hypot(dx, dz);
          if (l <= 6) continue;
          // The ground of the map slopes into the water over the last metres: the level of the quay is found further back.
          const x = i + 0.5 - (dx / l) * QUAY_INSET, z = j + 0.5 - (dz / l) * QUAY_INSET;
          const level = Math.max(y(x, z), y(x - (dx / l) * 1.5, z - (dz / l) * 1.5));
          if (level > QUAY_LOWEST) push(x, level, z, Math.atan2(-dx, -dz), 0);
        }
      }
      if (g === steps && i % STEP_SPACING === 1 && j % STEP_SPACING === 2) {
        const x = i + 0.5, z = j + 0.5, gx = (y(x + 1.5, z) - y(x - 1.5, z)) / 3, gz = (y(x, z + 1.5) - y(x, z - 1.5)) / 3;
        if (Math.hypot(gx, gz) > 0.12) push(x, y(x, z), z, Math.atan2(gx, gz), 1);
      }
    }
  }

  const { barriers } = tile;
  for (let n = 0; n < barriers.count; n++) {
    const kind = BARRIER_KINDS[barriers.kind[n]!]!, h = barriers.height[n]!;
    const wall = (kind === 'wall' || kind === 'retaining') && h >= WALL_LOW && h <= WALL_HIGH, rail = kind === 'railing' && h >= RAIL_LOW && h <= RAIL_HIGH;
    if (!wall && !rail) continue;
    const spacing = wall ? WALL_SPACING : RAIL_SPACING;
    let rest = spacing / 2;
    for (let v = barriers.start[n]!; v < barriers.start[n + 1]! - 1; v++) {
      const x0 = barriers.xz[v * 2]!, z0 = barriers.xz[v * 2 + 1]!, x1 = barriers.xz[v * 2 + 2]!, z1 = barriers.xz[v * 2 + 3]!, l = Math.hypot(x1 - x0, z1 - z0);
      let s = rest;
      for (; s < l; s += spacing) {
        const x = x0 + ((x1 - x0) * s) / l, z = z0 + ((z1 - z0) * s) / l;
        if (x < 3 || z < 3 || x > N - 3 || z > N - 3) continue;
        // Look to the lower side, where the view is; `n` points there.
        let nx = -(z1 - z0) / l, nz = (x1 - x0) / l;
        const low = (k: number): number => y(x + nx * 2 * k, z + nz * 2 * k) - (wet[ground[Math.floor(z + nz * 2.5 * k) * N + Math.floor(x + nx * 2.5 * k)]!] ? 5 : 0);
        if (low(1) > low(-1)) (nx = -nx), (nz = -nz);
        const yaw = Math.atan2(-nx, -nz);
        if (wall) push(x, Math.max(y(x, z), y(x - nx, z - nz)) + h, z, yaw, 2);
        else push(x - nx * RAIL_DISTANCE, y(x - nx * RAIL_DISTANCE, z - nz * RAIL_DISTANCE), z - nz * RAIL_DISTANCE, yaw, 3);
      }
      rest = s - l;
    }
  }
  return Float32Array.from(out);
}
