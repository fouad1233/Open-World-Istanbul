import type { TileData } from '@contracts';
import { hash2 } from '@core/index.ts';
import { EDGE, GROUND, sampleHeight, TILE_SIZE } from '@kit/world/index.ts';

/** Numbers per doorstep: x, z tile-local, y absolute. */
export const STEP_STRIDE = 3;
/** Metres in front of the wall and beside the middle of the door. */
const OUT = 0.55, ASIDE = 1.5;
/** One door in so many puts its bags out at all; the others carry them to the container. */
const SHARE = 0.3;

/** Where the bags of the houses stand: beside the entrance, on a surface made for people. */
export function doorsteps(tile: Pick<TileData, 'x' | 'z' | 'ground' | 'heights' | 'buildings'>): Float32Array {
  const out: number[] = [], b = tile.buildings;
  for (let p = 0; p < b.count; p++) {
    const ring = b.polyStart[p]!, v0 = b.ringStart[ring]!, v1 = b.ringStart[ring + 1]!;
    for (let v = v0; v < v1; v++) {
      if (!(b.edges[v]! & EDGE.door)) continue;
      const w = v + 1 < v1 ? v + 1 : v0;
      const x0 = b.xz[v * 2]!, z0 = b.xz[v * 2 + 1]!, dx = b.xz[w * 2]! - x0, dz = b.xz[w * 2 + 1]! - z0, l = Math.hypot(dx, dz);
      if (l < 4 || hash2(tile.x + x0, tile.z + z0, 5) > SHARE) break;
      const s = l / 2 + Math.min(ASIDE, l / 2 - 0.6), x = x0 + (dx * s - dz * OUT) / l, z = z0 + (dz * s + dx * OUT) / l;
      if (x < 1 || z < 1 || x >= TILE_SIZE - 1 || z >= TILE_SIZE - 1) break;
      if ((GROUND[tile.ground[Math.floor(z) * TILE_SIZE + Math.floor(x)]!]?.walk ?? 0) >= 0.5) out.push(x, z, sampleHeight(tile.heights, x, z));
      break;
    }
  }
  return Float32Array.from(out);
}
