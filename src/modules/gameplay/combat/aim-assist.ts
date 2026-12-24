import type { Point3 } from '@contracts';

export interface AimTarget { x: number; y: number; z: number }

/** Radians the view must turn to look from `o` at a point: `yaw` + = left, `pitch` + = up. */
export function lookFrom(o: Readonly<Point3>, at: AimTarget): { yaw: number; pitch: number } {
  const dx = at.x - o.x, dy = at.y - o.y, dz = at.z - o.z;
  return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) };
}

/** The target nearest to the line of sight; among equals the one close by. Index, or -1. */
export function softLock(o: Readonly<Point3>, d: Readonly<Point3>, targets: readonly AimTarget[], widest: number, reach: number): number {
  let best = -1, least = Infinity;
  targets.forEach((t, i) => {
    const dx = t.x - o.x, dy = t.y - o.y, dz = t.z - o.z, l = Math.hypot(dx, dy, dz);
    if (l > reach || l < 0.5) return;
    const angle = Math.acos(Math.min(1, (dx * d.x + dy * d.y + dz * d.z) / l));
    // Close people fill a wide angle.
    const free = Math.max(0, angle - Math.atan2(0.3, l)), rank = free + (l / reach) * 0.06;
    if (free > widest || rank >= least) return;
    [best, least] = [i, rank];
  });
  return best;
}
