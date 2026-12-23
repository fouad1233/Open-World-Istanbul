import type { Vec3, WorldService } from '@contracts';

export interface Doorstep {
  /** Feet of somebody who has just closed the door behind them. */
  position: Vec3;
  /** `rotation.y` with the back to the house. */
  yaw: number;
}

type Ground = Pick<WorldService, 'isInsideBuilding' | 'isWater' | 'surfaceHeight'>;

/** Metres between wall and body: enough for the capsule of the player and the leaf of the door. */
const CLEAR = 0.9, STEP = 0.25, REACH = 30;

/**
 * Places on the map lie somewhere in or near a house. Walks from there to the first free ground, along the direction of the
 * door when it is known, otherwise the shortest way out.
 */
export function findDoorstep(world: Ground, x: number, z: number, headingDeg?: number): Doorstep | null {
  const directions = headingDeg === undefined ? Array.from({ length: 24 }, (_, i) => (i * Math.PI) / 12) : [(headingDeg * Math.PI) / 180];
  const inside = world.isInsideBuilding(x, z);
  let best: { distance: number; dx: number; dz: number } | null = null;
  for (const a of directions) {
    const dx = Math.sin(a), dz = -Math.cos(a);
    let distance = 0;
    if (inside) {
      while (distance < REACH && world.isInsideBuilding(x + dx * distance, z + dz * distance)) distance += STEP;
    } else if (headingDeg === undefined) {
      // In front of the house: the wall is where a building begins, the door looks the other way.
      while (distance < 8 && !world.isInsideBuilding(x - dx * distance, z - dz * distance)) distance += STEP;
      if (distance >= 8) continue;
      distance = -distance + STEP;
    }
    const px = x + dx * (distance + CLEAR), pz = z + dz * (distance + CLEAR);
    if (distance >= REACH || world.isInsideBuilding(px, pz) || world.isWater(px, pz)) continue;
    if (!best || Math.abs(distance) < Math.abs(best.distance)) best = { distance, dx, dz };
  }
  if (!best) {
    // Nothing built here (or the tile is empty): stand where the map says.
    if (inside || world.isWater(x, z)) return null;
    const a = ((headingDeg ?? 0) * Math.PI) / 180;
    return { position: [x, world.surfaceHeight(x, z), z], yaw: -a };
  }
  const px = x + best.dx * (best.distance + CLEAR), pz = z + best.dz * (best.distance + CLEAR);
  return { position: [px, world.surfaceHeight(px, pz), pz], yaw: Math.atan2(-best.dx, -best.dz) };
}
