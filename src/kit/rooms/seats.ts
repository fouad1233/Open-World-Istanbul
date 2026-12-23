import type { GameContext, InteriorRoom, Vec3 } from '@contracts';
import '@contracts/ext/interiors.ts';
import '@contracts/ext/spots.ts';

/** Turns a direction inside the room (local `rotation.y`) into one of the world. */
export function worldYaw(room: InteriorRoom, yaw: number): number {
  const a = room.toWorld([0, 0, 0]), b = room.toWorld([-Math.sin(yaw), 0, -Math.cos(yaw)]);
  return Math.atan2(-(b[0] - a[0]), -(b[2] - a[2]));
}

/**
 * Seats without a table: benches, waiting rooms, warm marble. One can sit, nobody serves tea there.
 * For chairs at a table use `b.anchor('fixture.seat...')`. `seats`: x, height of the surface, z, local yaw.
 */
export function benches(ctx: GameContext, room: InteriorRoom, seats: ReadonlyArray<readonly [number, number, number, number]>, ...tags: string[]): void {
  const off = ctx.services.tryGet('spots')?.add(seats.map(([x, y, z, yaw]) => ({ kind: 'seat', position: room.toWorld([x, y, z]), yaw: worldYaw(room, yaw), pose: 'sit', tags: ['bench', ...tags] })));
  if (off) room.own(off);
}

/** Holds the player in a pose for some seconds; false when the player left the room in the meantime. `at` is local. */
export async function pose(ctx: GameContext, room: InteriorRoom, id: string, at: { position: Vec3; yaw: number; animation: string; hold?: string }, seconds: number): Promise<boolean> {
  const player = ctx.services.tryGet('player');
  if (!player) return false;
  const held = player.beginActivity(id, { ...at, position: room.toWorld(at.position), yaw: worldYaw(room, at.yaw) });
  try {
    await new Promise((done) => setTimeout(done, seconds * 1000));
  } finally {
    held.end();
  }
  return ctx.services.tryGet('interiors')?.current === room.id;
}
