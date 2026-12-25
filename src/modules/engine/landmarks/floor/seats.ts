import { hash2 } from '@core';
import { CELL } from './sizes.ts';

/** Metres from the back of somebody who sits to the feet, and how high a chair is. */
const LEGS = 0.55;
const CHAIR = 0.45;
/** Metres between two people, and the most seats of one landmark. */
const APART = 1.6;
const MOST = 40;

/** Places on stairs where people like to sit: on the lower half of a wide flight, looking down. `height` is Infinity where nobody can be. */
export function seatsOn(height: (x: number, z: number) => number, terrain: (x: number, z: number) => number, x0: number, z0: number, columns: number, rows: number, yaw: number): Float32Array {
  const found: Array<[x: number, y: number, z: number, yaw: number, luck: number]> = [];
  for (let j = 4; j < rows - 4; j++) for (let i = 4; i < columns - 4; i++) {
    const x = x0 + (i + 0.5) * CELL, z = z0 + (j + 0.5) * CELL, y = height(x, z), above = y - terrain(x, z);
    if (!(above > 0.4 && above < 2.4)) continue;
    for (let k = 0; k < 4; k++) {
      const a = yaw + (k * Math.PI) / 2, s = -Math.sin(a), c = -Math.cos(a), up = height(x - s * LEGS, z - c * LEGS), drop = (up - height(x + s * LEGS, z + c * LEGS)) / 2;
      // Stairs go on above, and are as wide as three people; turned against the raster they waver by two steps.
      if (!(drop > 0.15 && drop < 0.55 && up - y > 0.1 && up - y < 2 * drop) || ![-1.5, -0.75, 0.75, 1.5].every((d) => Math.abs(height(x + c * d, z - s * d) - y) < 0.36)) continue;
      // A step is rarely as high as a chair: half of the difference goes to the feet, half to the seat.
      found.push([x, y + (CHAIR - drop) / 2, z, a, hash2(Math.round(x * 2), Math.round(z * 2))]);
      break;
    }
  }
  const out: number[] = [];
  for (const [x, y, z, a] of found.sort((p, q) => p[4] - q[4])) {
    if (out.length >= MOST * 4) break;
    let free = true;
    for (let k = 0; k < out.length && free; k += 4) free = Math.hypot(out[k]! - x, out[k + 2]! - z) > APART;
    if (free) out.push(x, y, z, a);
  }
  return Float32Array.from(out);
}
