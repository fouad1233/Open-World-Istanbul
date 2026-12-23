import type { FarData } from '@contracts';

/** Lookups in the coarse picture of the whole city. Outside it the edge goes on. */
export class FarGrid {
  readonly #far: FarData;

  constructor(far: FarData) {
    this.#far = far;
  }

  height(x: number, z: number): number {
    const g = this.#far.heights;
    const gx = Math.min(Math.max((x - g.x) / g.cell, 0), g.width - 1.0001), gz = Math.min(Math.max((z - g.z) / g.cell, 0), g.height - 1.0001);
    const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
    const nw = j * g.width + i, sw = nw + g.width, h = g.data;
    // The same diagonal as in every other terrain grid of the game.
    if (fx + fz <= 1) return h[nw] + fx * (h[nw + 1] - h[nw]) + fz * (h[sw] - h[nw]);
    return h[sw + 1] + (1 - fx) * (h[sw] - h[sw + 1]) + (1 - fz) * (h[nw + 1] - h[sw + 1]);
  }

  /** Row of `worlds/ground.json`. */
  ground(x: number, z: number): number {
    const g = this.#far.ground;
    return g.data[cell(z - g.z, g.cell, g.height) * g.width + cell(x - g.x, g.cell, g.width)];
  }

  /** Index into `WorldIndex.neighbourhoods`. */
  neighbourhood(x: number, z: number): number {
    const g = this.#far.neighbourhood;
    return g.data[cell(z - g.z, g.cell, g.height) * g.width + cell(x - g.x, g.cell, g.width)];
  }
}

const cell = (metres: number, size: number, count: number): number => Math.min(Math.max(Math.floor(metres / size), 0), count - 1);
