/** Finds where a scene can begin: at the right kind of ground, far enough and not in front of the player's eyes. */
import type { GameContext, Vec3 } from '@contracts';
import type { CityEvent } from './types.ts';

export interface Site { at: Vec3; yaw: number }

/** Beyond this nobody notices something appear. */
const UNSEEN = 140;

export function findSite(ctx: GameContext, event: CityEvent, forced: boolean, random: () => number): Site | null {
  const { services } = ctx, world = services.get('world'), camera = services.tryGet('render')?.camera, player = services.tryGet('player');
  const eye = player?.position ?? camera?.position;
  if (!eye) return null;
  const e = camera?.matrixWorld.elements;
  // Camera forward is its -Z axis.
  const look = e ? Math.atan2(e[8]!, e[10]!) : (player?.yaw ?? 0);
  const fits = (at: Vec3): boolean => {
    const dx = at[0] - eye.x, dz = at[2] - eye.z, d = Math.hypot(dx, dz);
    if (d < event.distance[0] || d > event.distance[1] || !world.isReady(at[0], at[2], 8)) return false;
    const off = Math.atan2(Math.sin(Math.atan2(-dx, -dz) - look), Math.cos(Math.atan2(-dx, -dz) - look));
    return d > UNSEEN || Math.abs(off) > 1.25;
  };
  if (typeof event.site !== 'string') {
    const p = world.toLocal(event.site);
    let { x, z } = p, yaw = 0;
    if (event.facing) {
      const to = world.toLocal(event.facing), d = Math.hypot(to.x - p.x, to.z - p.z) || 1, dx = (to.x - p.x) / d, dz = (to.z - p.z) / d;
      yaw = Math.atan2(-dx, -dz);
      for (let step = 0; step < 150 && !world.isWater(x + dx * 5, z + dz * 5); step++) [x, z] = [x + dx * 2, z + dz * 2];
    }
    const at: Vec3 = [x, world.surfaceHeight(x, z, world.groundHeight(x, z) + 2), z];
    return forced || fits(at) ? { at, yaw } : null;
  }
  const ahead = (d: number): Site => {
    const x = eye.x - Math.sin(look) * d, z = eye.z - Math.cos(look) * d;
    return { at: [x, world.surfaceHeight(x, z, eye.y + 1), z], yaw: look };
  };
  // Asked for by hand: right in front of whoever asks.
  if (forced && event.site === 'walk') return ahead(11);
  for (let attempt = 0; attempt < 14; attempt++) {
    const angle = forced ? look + (attempt ? (random() - 0.5) * 1.2 : 0) : random() * Math.PI * 2;
    const d = forced ? 14 + attempt * 1.5 : event.distance[0] + random() * (event.distance[1] - event.distance[0]);
    const x = eye.x - Math.sin(angle) * d, z = eye.z - Math.cos(angle) * d;
    const site = event.site === 'shore' ? shore(ctx, x, z) : street(ctx, event.site as 'road' | 'walk', x, z);
    if (site && (forced || fits(site.at))) return site;
  }
  return forced ? ahead(14) : null;
}

function yawToWater(ctx: GameContext, x: number, z: number): number | null {
  const world = ctx.services.get('world');
  for (const r of [14, 40, 90]) for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    if (world.isWater(x - Math.sin(a) * r, z - Math.cos(a) * r)) return a;
  }
  return null;
}

function shore(ctx: GameContext, x: number, z: number): Site | null {
  const world = ctx.services.get('world');
  if (world.isWater(x, z) || world.isInsideBuilding(x, z)) return null;
  const yaw = yawToWater(ctx, x, z);
  return yaw === null ? null : { at: [x, world.surfaceHeight(x, z, world.groundHeight(x, z) + 2), z], yaw };
}

/** `road`: on the lane, forward along it. `walk`: beside the road, forward towards it. */
function street(ctx: GameContext, kind: 'road' | 'walk', x: number, z: number): Site | null {
  const hit = ctx.services.tryGet('roads')?.nearest(x, z, { mode: 'car', maxDistance: 40 });
  if (!hit || hit.edge.bridge || hit.edge.tunnel || hit.edge.class === 'motorway' || hit.edge.class === 'trunk') return null;
  const lane = ctx.services.tryGet('roads')!.sample(hit.lane);
  if (kind === 'road') return { at: [lane.x, lane.y, lane.z], yaw: lane.yaw };
  const world = ctx.services.get('world');
  // To the right of the driving direction is the pavement.
  const rx = Math.cos(lane.yaw), rz = -Math.sin(lane.yaw), out = hit.edge.width / 2 + 2.4;
  const px = hit.point[0] + rx * out, pz = hit.point[2] + rz * out;
  if (world.isWater(px, pz) || world.isInsideBuilding(px, pz)) return null;
  return { at: [px, world.surfaceHeight(px, pz, hit.point[1] + 1.2), pz], yaw: Math.atan2(rx, rz) };
}
