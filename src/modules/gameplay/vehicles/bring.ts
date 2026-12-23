import type { GameContext, VehicleManifest, VehicleService } from '@contracts';

/** Rings of the search for open water, metres. */
const RINGS = [10, 20, 40, 80, 160, 320];

/** Developer panel: puts a vehicle in front of the player, boats on the nearest water. False when there is no place. */
export async function bring(ctx: GameContext, vehicles: VehicleService, v: VehicleManifest): Promise<boolean> {
  const player = ctx.services.tryGet('player'), world = ctx.services.tryGet('world');
  if (!player) return false;
  const { x, y, z } = player.position, { length } = v.dimensions, reach = 3 + length / 2, yaw = player.yaw;
  if (v.kind !== 'boat') {
    const px = x - Math.sin(yaw) * reach, pz = z - Math.cos(yaw) * reach;
    await vehicles.spawn(v.id, { position: [px, (world?.surfaceHeight(px, pz, y + 3) ?? y) + 0.2, pz], yaw: yaw + Math.PI / 2, mode: 'dynamic' });
    return true;
  }
  for (const r of RINGS) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, px = x + Math.sin(a) * (r + reach), pz = z + Math.cos(a) * (r + reach);
    if (!world?.isWater(px, pz) || world.waterDepth(px, pz) < 2) continue;
    await vehicles.spawn(v.id, { position: [px, 0.2, pz], yaw: a + Math.PI / 2, mode: 'dynamic' });
    return true;
  }
  return false;
}
