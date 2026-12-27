import type { WorldService } from '@contracts';
import { standOn, type Standing } from '@kit/vehicle/stand.ts';
import type { Motion } from './motion.ts';

/** A line on the road is never further off the ground than this (m): what lies higher is another storey, what lies lower is below a bridge. */
const ABOVE = 1.2, BELOW = 1.6;
/** Radians; more is the edge of a wall, not a street. */
const STEEP = 0.5;
const bed: Standing = { y: 0, pitch: 0, roll: 0 };

/** How four wheels stand on what is drawn near the height `y`; null = nothing there that could be meant. The answer is overwritten by the next call. */
export function bedUnder(world: Pick<WorldService, 'surfaceHeight'>, { front, rear, side }: Motion['track'], x: number, y: number, z: number, yaw: number): Standing | null {
  standOn((px, pz) => world.surfaceHeight(px, pz, y + ABOVE), x, z, yaw, front, rear, side, bed);
  return bed.y - y > ABOVE || y - bed.y > BELOW || Math.abs(bed.pitch) > STEEP || Math.abs(bed.roll) > STEEP ? null : bed;
}
