import type { SurfaceType } from '@contracts';

export interface Ground {
  isInsideBuilding(x: number, z: number): boolean;
  isWater(x: number, z: number): boolean;
  surfaceType(x: number, z: number): SurfaceType;
  surfaceHeight(x: number, z: number): number;
  /** Metres between a point and the edge of the nearest carriageway; negative = on it. */
  roadside(x: number, z: number): number;
}

const NO_STAND = new Set<SurfaceType>(['asphalt', 'rail', 'water', 'rock']);

/** Height of the ground when something with this radius can stand there: level, dry, off the road, off the walls. */
export function standsAt(g: Ground, x: number, z: number, radius: number): number | null {
  let low = Infinity, high = -Infinity;
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
    const px = x + dx * radius, pz = z + dz * radius;
    if (g.isInsideBuilding(px, pz) || g.isWater(px, pz) || NO_STAND.has(g.surfaceType(px, pz))) return null;
    const y = g.surfaceHeight(px, pz);
    low = Math.min(low, y);
    high = Math.max(high, y);
  }
  return high - low < 0.14 && g.roadside(x, z) > radius + 0.25 ? low : null;
}

export interface Standing {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

/** A place for a stall around a stop or a gate, its front turned to where the people come from. `r` 0..1 picks the side. */
export function stallPlace(g: Ground, x: number, z: number, r: number, radius: number, free: (x: number, z: number) => boolean): Standing | null {
  for (const distance of [4, 6, 8.5, 11]) for (let i = 0; i < 10; i++) {
    const a = (r + i / 10) * Math.PI * 2, px = x + Math.sin(a) * distance, pz = z + Math.cos(a) * distance;
    if (!free(px, pz)) continue;
    const y = standsAt(g, px, pz, radius);
    if (y !== null) return { x: px, y, z: pz, yaw: Math.atan2(px - x, pz - z) };
  }
  return null;
}

/** Tables on both sides of a door, along the wall; `yaw` = the way the door looks. The way in stays free. */
export function terrace(g: Ground, door: { x: number; z: number; yaw: number }, count: number, radius: number, free: (x: number, z: number) => boolean): Standing[] {
  const out: Standing[] = [], fx = -Math.sin(door.yaw), fz = -Math.cos(door.yaw);
  for (const side of [1, -1, 2, -2]) {
    if (out.length >= count) break;
    const along = Math.sign(side) * (0.95 + radius + (Math.abs(side) - 1) * (radius * 2 + 0.35));
    const x = door.x + fx * (radius + 0.3) + fz * along, z = door.z + fz * (radius + 0.3) - fx * along;
    if (!free(x, z)) continue;
    const y = standsAt(g, x, z, radius);
    if (y !== null) out.push({ x, y, z, yaw: door.yaw });
  }
  return out;
}
