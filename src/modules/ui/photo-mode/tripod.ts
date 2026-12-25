/** Where the camera may go: near the player, over ground and water, not through walls. */
import type { Point3 } from '@contracts';

export interface Room {
  /** The camera stays within `reach` metres of it. */
  centre: Point3;
  reach: number;
  /** Highest solid thing under this place: ground, deck, water. */
  floor(x: number, y: number, z: number): number;
  /** A ball of the size of the camera touches something here. */
  blocked(x: number, y: number, z: number): boolean;
}

const OVER_GROUND = 0.35;

/** One step. What is blocked slides along: each axis is tried on its own. Writes into `at`. */
export function step(at: Point3, dx: number, dy: number, dz: number, room: Room): void {
  const { centre: c, reach } = room, stuck = room.blocked(at.x, at.y, at.z);
  const go = (x: number, y: number, z: number): void => {
    const low = room.floor(x, y, z) + OVER_GROUND;
    let ny = Math.max(y, low), nx = x, nz = z;
    const d = Math.hypot(nx - c.x, ny - c.y, nz - c.z);
    if (d > reach) {
      const k = reach / d;
      nx = c.x + (nx - c.x) * k;
      nz = c.z + (nz - c.z) * k;
      ny = Math.max(c.y + (ny - c.y) * k, room.floor(nx, c.y + (ny - c.y) * k, nz) + OVER_GROUND);
    }
    // Who starts inside a wall must be able to get out.
    if (!stuck && room.blocked(nx, ny, nz)) return;
    at.x = nx;
    at.y = ny;
    at.z = nz;
  };
  // No step longer than the ball, or thin walls are jumped.
  const parts = Math.min(24, Math.max(1, Math.ceil(Math.hypot(dx, dy, dz) / 0.3)));
  for (let i = 0; i < parts; i++) {
    if (dx) go(at.x + dx / parts, at.y, at.z);
    if (dz) go(at.x, at.y, at.z + dz / parts);
    if (dy) go(at.x, at.y + dy / parts, at.z);
  }
}
