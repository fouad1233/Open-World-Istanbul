/** Metres from the back of somebody who sits to the feet. */
const LEGS = 0.55;
const STEP = 0.5;

export interface Seat { x: number; z: number; yaw: number; /** What one sits on, and where the feet are. */ top: number; foot: number }

/** The nearest stair or plinth to sit on: a drop the height of a shin, facing `yaw` if there is a choice. `height` answers NaN where nobody can be. */
export function ledgeNear(height: (x: number, z: number) => number, x: number, z: number, yaw: number, radius = 2.5): Seat | null {
  let best: Seat | null = null, score = Infinity;
  for (let dz = -radius; dz <= radius; dz += STEP) for (let dx = -radius; dx <= radius; dx += STEP) {
    const d = Math.hypot(dx, dz), px = x + dx, pz = z + dz;
    if (d > radius || d >= score) continue;
    const top = height(px, pz);
    for (let k = 0; k < 8; k++) {
      const a = yaw + (k * Math.PI) / 4, foot = height(px - Math.sin(a) * LEGS, pz - Math.cos(a) * LEGS), s = d + Math.min(k, 8 - k) * 0.35;
      if (s < score && top - foot > 0.24 && top - foot < 0.62) [best, score] = [{ x: px, z: pz, yaw: a, top, foot }, s];
    }
  }
  return best;
}
