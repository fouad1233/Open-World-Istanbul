import type { TileData } from '@contracts';
import { GROUND, sampleHeight, TILE_SIZE } from '@kit/world/index.ts';

const kindAt = (tile: TileData, x: number, z: number): (typeof GROUND)[number] => GROUND[tile.ground[Math.min(TILE_SIZE - 1, Math.max(0, Math.floor(z))) * TILE_SIZE + Math.min(TILE_SIZE - 1, Math.max(0, Math.floor(x)))]!]!;

/** Height of the street, raised pavements included; tile-local metres. */
export const groundHeight = (tile: TileData, x: number, z: number): number => sampleHeight(tile.heights, x, z) + (kindAt(tile, x, z).raised ?? 0);

/** Ground on which a shop may put something: no lane, no house. */
export function isPavement(tile: TileData, x: number, z: number): boolean {
  const g = kindAt(tile, x, z);
  return g.walk >= 0.4 && !g.drive && g.id !== 'building';
}

/** Metres to the house across, Infinity where none stands within 9 m. */
export function laneAcross(tile: TileData, at: (u: number, d: number) => readonly [number, number]): number {
  for (let d = 1.5; d < 9; d += 0.5) {
    const [x, z] = at(0, d);
    if (x < 0 || z < 0 || x >= TILE_SIZE || z >= TILE_SIZE) return Infinity;
    if (kindAt(tile, x, z).id === 'building') return d + 0.4;
  }
  return Infinity;
}
