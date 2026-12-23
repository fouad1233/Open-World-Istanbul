import type { GameContext, LightHandle } from '@contracts';

/** Metres in front of the hand: a pool of light on the ground ahead reads better than a bright hand. */
const AHEAD = 3.2;

/** The light of the torch while it is in the hand. */
export class Flashlight {
  #light: LightHandle | null = null;
  readonly #ctx: GameContext;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  switch(on: boolean): void {
    if (on === (this.#light !== null)) return;
    this.#light?.remove();
    this.#light = on ? (this.#ctx.services.tryGet('lights')?.add({ position: [0, 0, 0], color: '#fff1cf', intensity: 55, range: 14, when: 'always' }) ?? null) : null;
  }

  update(): void {
    const player = this.#ctx.services.tryGet('player');
    if (this.#light && player) this.#light.position.set(player.position.x - Math.sin(player.yaw) * AHEAD, player.position.y + 1.5, player.position.z - Math.cos(player.yaw) * AHEAD);
  }
}
