import type { GameContext } from '@contracts';
import type { Ground, Size } from './places.ts';

const UP = 0.25;

/** The real city, seen from the height of the player: under a bridge the car stands under the bridge. */
export function cityGround(ctx: GameContext, eye: number): Ground {
  const { services } = ctx, world = services.tryGet('world'), physics = services.get('physics'), roads = services.tryGet('roads'), player = services.tryGet('player');
  const height = (x: number, z: number): number => world?.surfaceHeight(x, z, eye + 2.5) ?? 0;
  return {
    stand(x: number, z: number, yaw: number, { length, width }: Size): number | null {
      const s = Math.sin(yaw), c = Math.cos(yaw), radius = Math.max(0.6, width / 2), reach = Math.max(0, length / 2 - radius), spheres = Math.max(2, Math.ceil(length / (radius * 1.6)));
      const front = height(x - s * reach, z - c * reach), back = height(x + s * reach, z + c * reach), y = height(x, z);
      if (Math.abs(front - back) > length * 0.28 || Math.abs((front + back) / 2 - y) > 0.5 || Math.abs(y - eye) > 12) return null;
      for (let i = 0; i < spheres; i++) {
        const t = (i / (spheres - 1)) * 2 - 1, px = x - s * reach * t, pz = z - c * reach * t, ground = y + ((front - back) / 2) * t;
        if (world && (world.isInsideBuilding(px, pz) || (world.isWater(px, pz) && ground < 0.6))) return null;
        const hits = physics.overlapSphere({ x: px, y: ground + UP + 0.35 + radius, z: pz }, radius, ['static', 'vehicle', 'character', 'prop']);
        if (hits.some((h) => { const owner = physics.ownerOf(h); return !owner || owner !== player; })) return null;
      }
      return Math.max(y, front, back) + UP;
    },
    road(x: number, z: number): number | null {
      const hit = roads?.nearest(x, z, { mode: 'car', maxDistance: 6, y: eye });
      if (!hit) return null;
      return roads!.sample(hit.lane).yaw;
    },
    depth: (x, z) => (world?.isWater(x, z) ? world.waterDepth(x, z) : 0),
  };
}
