import type { GameContext, InteriorRoom, Vec3 } from '@contracts';
import { placeMusic } from '@kit/music/index.ts';

/** `fasil` = band in a tavern, `oud` = one quiet player, `gramophone` = shellac of 1916 to 1919. */
export type RoomMusic = 'fasil' | 'oud' | 'gramophone';

/** A band in the corner, a gramophone on the table: endless music from one place of the room, until the player leaves. */
export function playMusic(ctx: GameContext, room: InteriorRoom, kind: RoomMusic, at: Vec3, volume = 0.7): void {
  const audio = ctx.services.tryGet('audio');
  if (!audio) return;
  const [x, y, z] = room.toWorld(at), sound = audio.play(placeMusic(audio, kind), { position: { x, y, z }, volume, loop: true, bus: 'music', refDistance: 3 });
  room.own(() => sound.stop(0.8));
}
