import type { WorldService } from '@contracts';

export interface Ground { x: number; y: number; z: number }

/** Free enough to stand on: dry, not a building, level, not the middle of a road. */
function good(world: WorldService, x: number, z: number): boolean {
  if (world.isWater(x, z) || world.isInsideBuilding(x, z)) return false;
  const y = world.surfaceHeight(x, z);
  for (const [dx, dz] of [[1.6, 0], [-1.6, 0], [0, 1.6], [0, -1.6]] as const) {
    if (world.isWater(x + dx, z + dz) || world.isInsideBuilding(x + dx, z + dz) || Math.abs(world.surfaceHeight(x + dx, z + dz) - y) > 0.7) return false;
  }
  return world.surfaceType(x, z) !== 'asphalt';
}

/** The nearest free place within 24 m; the wanted one when nothing is better. */
export function settle(world: WorldService, x: number, z: number, exact = false): Ground {
  const at = (px: number, pz: number): Ground => ({ x: px, y: world.surfaceHeight(px, pz), z: pz });
  if (exact) return at(x, z);
  for (let r = 0; r <= 24; r += 2) {
    const steps = r ? Math.max(6, r * 2) : 1;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r;
      if (good(world, px, pz)) return at(px, pz);
    }
  }
  return at(x, z);
}
