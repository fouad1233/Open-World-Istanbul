import type { ModelData } from '@contracts';
import type { GroundPatch } from '@contracts/ext/landmarks.ts';
import { LATTICE } from './sizes.ts';

/** Free metres around the model, so that people have somewhere to come from. */
const MARGIN = 2;
/** Two lattice steps are one 8 m square of the floor raster. */
const SQUARE = LATTICE * 2;

/** Heights asked for in one go, about a millisecond. */
const SLICE = 4000;

/** The terrain below a model in the lattice of the map: between its points it is exact. */
export async function groundUnder({ min, max }: ModelData['bounds'], [x, , z]: readonly [number, number, number], yaw: number, height: (x: number, z: number) => number, pause: () => Promise<void>): Promise<GroundPatch> {
  const c = Math.cos(yaw), s = Math.sin(yaw), xs: number[] = [], zs: number[] = [];
  for (const px of [min[0], max[0]]) for (const pz of [min[2], max[2]]) {
    xs.push(x + px * c + pz * s);
    zs.push(z + pz * c - px * s);
  }
  const x0 = Math.floor((Math.min(...xs) - MARGIN) / SQUARE) * SQUARE, z0 = Math.floor((Math.min(...zs) - MARGIN) / SQUARE) * SQUARE;
  const columns = Math.ceil((Math.max(...xs) + MARGIN - x0) / SQUARE) * 2 + 1, rows = Math.ceil((Math.max(...zs) + MARGIN - z0) / SQUARE) * 2 + 1;
  const heights = new Float32Array(columns * rows);
  for (let j = 0, asked = 0; j < rows; j++, asked += columns) {
    // A bridge covers a square kilometre.
    if (asked > SLICE) {
      await pause();
      asked = 0;
    }
    for (let i = 0; i < columns; i++) heights[j * columns + i] = height(x0 + i * LATTICE, z0 + j * LATTICE);
  }
  return { x: x0, z: z0, columns, rows, heights };
}
