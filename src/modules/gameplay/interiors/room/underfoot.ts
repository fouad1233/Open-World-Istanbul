import type { InteriorDef } from '@contracts';
import type { RoomGround } from '@contracts/ext/interiors.ts';

/** Floor materials of the rooms by how they sound. */
const SOUND: Readonly<Record<string, RoomGround>> = {
  parquet: 'wood', 'wood-deck': 'wood', 'wood-light': 'wood', 'wood-dark': 'wood', 'wood-painted': 'wood',
  marble: 'tile', granite: 'tile', terrazzo: 'tile', tile: 'tile', 'paving-slab': 'cobble', concrete: 'concrete', carpet: 'carpet',
};
const RUGS = new Set(['rug', 'bath-mat']);
/** Size of a rug that does not say it (see `furniture/living.ts`), metres. */
const RUG = { w: 2, d: 1.4 };

/** What one walks on at a point of a room (local metres): a rug, else the floor of the plan, else what the room says about itself. */
export function underfoot(def: Pick<InteriorDef, 'plan' | 'furniture' | 'ground'>, x: number, z: number): RoomGround | null {
  for (const f of def.furniture ?? []) {
    if (!RUGS.has(f.kind)) continue;
    const yaw = f.yaw ?? 0, dx = x - f.at[0], dz = z - f.at[f.at.length - 1]!, c = Math.cos(yaw), s = Math.sin(yaw);
    if (Math.abs(dx * c - dz * s) <= (f.w ?? RUG.w) / 2 && Math.abs(dx * s + dz * c) <= (f.d ?? RUG.d) / 2) return 'carpet';
  }
  const floor = def.plan?.floors.find(({ min, max }) => x >= Math.min(min[0], max[0]) && x <= Math.max(min[0], max[0]) && z >= Math.min(min[1], max[1]) && z <= Math.max(min[1], max[1]));
  return (floor && SOUND[floor.mat]) ?? def.ground ?? null;
}
