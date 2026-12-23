import type { GameContext, PlayerService, Vec3 } from '@contracts';
import type { Bag } from './bag.ts';

/** An arm's length and two steps. */
const BIN_REACH = 2.8;

/** Everything that leaves the bag into the world: laid down, thrown into a bin, thrown away. */
export class Throwing {
  readonly #ctx: GameContext;
  readonly #bag: Bag;

  constructor(ctx: GameContext, bag: Bag) {
    this.#ctx = ctx;
    this.#bag = bag;
  }

  get binNear(): boolean {
    const player = this.#ctx.services.tryGet('player');
    return Boolean(player && this.#ctx.services.tryGet('spots')?.near(player.position.x, player.position.z, BIN_REACH, 'bin').length);
  }

  /** Laid down in front of the feet, can be picked up again. */
  drop(id: string, n = 1): boolean {
    const { services } = this.#ctx;
    const player = services.tryGet('player'), world = services.tryGet('worldItems');
    if (!player || !world || !this.#bag.remove(id, n)) return false;
    player.character.play('pickup', { once: true, upperBody: true });
    world.drop({ item: id, count: n, position: before(player, 0.55, 0.7), velocity: before(player, 0.5, 0, true), from: player });
    return true;
  }

  throwAway(id: string): 'bin' | 'street' | null {
    const { services, events } = this.#ctx;
    const player = services.tryGet('player');
    if (!player || !this.#bag.remove(id)) return null;
    const tidy = this.binNear;
    player.character.play('throw', { once: true, upperBody: true });
    if (tidy) services.tryGet('audio')?.play('home.bin', { position: player.position });
    else services.tryGet('worldItems')?.drop({ item: id, position: before(player, 0.5, 1.3), velocity: before(player, 3.2, 1.6, true), from: player });
    events.emit('litter:thrown', { item: id, tidy, position: before(player, 0.5, 0) });
    return tidy ? 'bin' : 'street';
  }
}

/** A point, or with `direction` a vector, ahead of the player. */
function before(player: PlayerService, ahead: number, up: number, direction = false): Vec3 {
  const x = -Math.sin(player.yaw) * ahead, z = -Math.cos(player.yaw) * ahead;
  return direction ? [x, up, z] : [player.position.x + x, player.position.y + up, player.position.z + z];
}
