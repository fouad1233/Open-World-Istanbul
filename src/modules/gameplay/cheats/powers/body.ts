import type { GameContext, Unsubscribe } from '@contracts';
import type { CheatPowers } from '@contracts/ext/cheats.ts';
import type { Legs } from './legs.ts';

/** Never hurt, never hungry, never out of breath. */
export class BodyPowers {
  readonly #ctx: GameContext;
  readonly #powers: CheatPowers;
  readonly #legs: Pick<Legs, 'soft'>;
  readonly #off: Unsubscribe;
  /** Last value we wrote; a mission that protects the player is left alone. */
  #shield = false;

  constructor(ctx: GameContext, powers: CheatPowers, legs: Pick<Legs, 'soft'>) {
    this.#ctx = ctx;
    this.#powers = powers;
    this.#legs = legs;
    // Drowning is the only damage the contract reports before it counts; giving it back at once keeps the lungs of the player private.
    this.#off = ctx.events.on('player:damaged', ({ info }) => {
      if (powers.tireless && info.type === 'drown') ctx.services.tryGet('player')?.heal(info.amount);
    });
  }

  update(): void {
    const { immortal, fed, tireless } = this.#powers, player = this.#ctx.services.tryGet('player'), shield = immortal || this.#legs.soft;
    if (!player) return;
    if (shield !== this.#shield) player.invincible = this.#shield = shield;
    if (fed) player.hunger = 0;
    if (tireless) player.stamina = 1;
  }

  dispose(): void {
    this.#off();
    const player = this.#ctx.services.tryGet('player');
    if (this.#shield && player) player.invincible = false;
  }
}
