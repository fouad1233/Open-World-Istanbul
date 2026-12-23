import type { GroundDef, TileData } from '@contracts';
import { GROUND, HEIGHT_ROW, TILE_SIZE } from '@kit/world/index.ts';

/** What the ground is and how high, inside one tile. */
export class Ground {
  readonly #tile: TileData;
  constructor(tile: TileData) {
    this.#tile = tile;
  }

  at(x: number, z: number): GroundDef | null {
    return x < 0 || z < 0 || x >= TILE_SIZE || z >= TILE_SIZE ? null : GROUND[this.#tile.ground[Math.floor(z) * TILE_SIZE + Math.floor(x)]];
  }

  height(x: number, z: number): number {
    const fx = Math.min(Math.max(x / 4, -1), 128.99), fz = Math.min(Math.max(z / 4, -1), 128.99), i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, h = this.#tile.heights, k = (j + 1) * HEIGHT_ROW + i + 1;
    return (h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + HEIGHT_ROW] * (1 - a) + h[k + HEIGHT_ROW + 1] * a) * b;
  }
}
