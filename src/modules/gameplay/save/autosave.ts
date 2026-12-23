import type { GameContext } from '@contracts';

/** Seconds. */
const EVERY = 240, AT_LEAST_BETWEEN = 20, CALM_FOR = 2, SAFE_AFTER_DAMAGE = 12;

/** Decides when the game saves by itself. Pure bookkeeping; `calm` and `save` come from outside. */
export class Autosave {
  #since = 0;
  #calm = 0;
  #danger = 0;
  #asked = false;
  readonly #save: () => void;

  constructor(save: () => void) {
    this.#save = save;
  }

  /** After buying, sleeping, a finished job. */
  request(): void {
    this.#asked = true;
  }

  hurt(): void {
    this.#danger = SAFE_AFTER_DAMAGE;
  }

  get safe(): boolean {
    return this.#danger <= 0 && this.#calm >= CALM_FOR;
  }

  update(dt: number, calm: boolean): void {
    this.#since += dt;
    this.#danger -= dt;
    this.#calm = calm && this.#danger <= 0 ? this.#calm + dt : 0;
    if (this.safe && this.#since >= (this.#asked ? AT_LEAST_BETWEEN : EVERY)) this.now();
  }

  /** Any save counts, also one the player made. */
  done(): void {
    this.#since = 0;
    this.#asked = false;
  }

  now(): void {
    this.done();
    this.#save();
  }
}

/** Nothing dangerous happens and the place is one where the player can start again. */
export function isCalm({ services }: GameContext): boolean {
  const player = services.tryGet('player');
  if (!player?.alive || (services.tryGet('wanted')?.level ?? 0) > 0 || services.tryGet('missions')?.active) return false;
  if (Math.abs(player.velocity.y) > 1.5) return false;
  if (player.mode === 'vehicle') {
    const kind = player.vehicle?.def.kind;
    return kind !== 'plane' && kind !== 'helicopter' ? true : Math.abs(player.vehicle!.speed) < 3 && player.vehicle!.velocity.y > -0.5;
  }
  return player.mode === 'foot' || player.mode === 'activity';
}
