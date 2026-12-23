import type { Vehicle } from '@contracts';

/** Seconds a hit is seen coming: two physics steps and a little. */
const AHEAD = 0.05;
const MARGIN = 0.08;

type Box = Pick<Vehicle, 'position' | 'velocity' | 'yaw' | 'def'>;

/** Rectangles of two vehicles on the map, moved on by `AHEAD` seconds: do they overlap? */
export function aboutToHit(a: Box, b: Box): boolean {
  if (Math.abs(a.position.y - b.position.y) > Math.max(a.def.dimensions.height, b.def.dimensions.height)) return false;
  const dx = b.position.x - a.position.x + (b.velocity.x - a.velocity.x) * AHEAD, dz = b.position.z - a.position.z + (b.velocity.z - a.velocity.z) * AHEAD;
  const [as, ac, bs, bc] = [Math.sin(a.yaw), Math.cos(a.yaw), Math.sin(b.yaw), Math.cos(b.yaw)];
  const [aw, al, bw, bl] = [a.def.dimensions.width / 2, a.def.dimensions.length / 2, b.def.dimensions.width / 2, b.def.dimensions.length / 2];
  // Right = (c, -s), back = (s, c) for each of them.
  const cross = Math.abs(ac * bc + as * bs), skew = Math.abs(ac * bs - as * bc);
  return Math.abs(dx * ac - dz * as) < aw + bw * cross + bl * skew + MARGIN && Math.abs(dx * as + dz * ac) < al + bl * cross + bw * skew + MARGIN
    && Math.abs(dx * bc - dz * bs) < bw + aw * cross + al * skew + MARGIN && Math.abs(dx * bs + dz * bc) < bl + al * cross + aw * skew + MARGIN;
}
