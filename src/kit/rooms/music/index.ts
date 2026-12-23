import type { GameContext, InteriorRoom, SynthFactory, Vec3 } from '@contracts';
import { StationPlayer } from '@kit/music/engine/station-player.ts';
import type { RoomMusic } from './programs.ts';
export type { RoomMusic } from './programs.ts';

// Vite only finds a worker that is written out in full.
const WORKERS: Readonly<Record<RoomMusic, () => Worker>> = {
  fasil: () => new Worker(new URL('./fasil-worker.ts', import.meta.url), { type: 'module' }),
  oud: () => new Worker(new URL('./oud-worker.ts', import.meta.url), { type: 'module' }),
  gramophone: () => new Worker(new URL('./gramophone-worker.ts', import.meta.url), { type: 'module' }),
};

const player = (kind: RoomMusic): SynthFactory => (ctx, output) => {
  const music = new StationPlayer(WORKERS[kind](), ctx, output, 7, `room-${kind}`);
  return { stop: (when) => void setTimeout(() => music.stop(), Math.max(0, when - ctx.currentTime) * 1000) };
};

/** A band in the corner, a gramophone on the table: endless music from one place of the room, until the player leaves. */
export function playMusic(ctx: GameContext, room: InteriorRoom, kind: RoomMusic, at: Vec3, volume = 0.7): void {
  const audio = ctx.services.tryGet('audio'), id = `room-music.${kind}`;
  if (!audio) return;
  if (!audio.has(id)) audio.register(id, player(kind));
  const [x, y, z] = room.toWorld(at), sound = audio.play(id, { position: { x, y, z }, volume, loop: true, bus: 'music', refDistance: 3 });
  room.own(() => sound.stop(0.8));
}
