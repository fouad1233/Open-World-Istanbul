import type { CameraMode, GameContext, PlayerService } from '@contracts';
import '@contracts/ext/input.ts';

/** Seconds without a touch until the camera starts to wander by itself. */
const DREAMY_AFTER = 14;
const MUSIC = 1.4;
/** Health per second, and the share of full health a rest can reach. A cafe or a bed does more than a kerb. */
const REST = 0.7, REST_UP_TO = 0.6;

/** What makes a seat worth it: the view, the music, a little strength. */
export class Comfort {
  readonly #ctx: GameContext;
  readonly #player: PlayerService;
  #quiet = 0;
  #before: CameraMode | null = null;
  #loud = false;

  constructor(ctx: GameContext, player: PlayerService) {
    this.#ctx = ctx;
    this.#player = player;
  }

  get watching(): boolean {
    return this.#before !== null;
  }

  watch(): void {
    const camera = this.#ctx.services.tryGet('camera');
    if (!camera || this.#before) return;
    this.#before = camera.mode;
    camera.mode = 'cinematic';
    // The press that has chosen the view is not yet a wish to look around.
    this.#quiet = -0.5;
  }

  #lookAgain(): void {
    const camera = this.#ctx.services.tryGet('camera');
    // Only undo our own choice.
    if (camera && this.#before && camera.mode === 'cinematic') camera.mode = this.#before;
    this.#before = null;
  }

  update(dt: number, busy: boolean): void {
    const { services } = this.#ctx, player = this.#player, input = services.tryGet('input');
    if (!this.#loud) {
      this.#loud = true;
      services.tryGet('audio')?.setBusVolume('music', MUSIC);
    }
    if (player.health < player.maxHealth * REST_UP_TO) player.heal(REST * dt);
    player.stamina = Math.min(1, player.stamina + dt * 0.25);

    this.#quiet += dt;
    const look = input?.look, turned = look ? Math.hypot(look.x, look.y) > 0.004 : false;
    const touched = turned || (input?.pressed('interact') ?? false) || (input?.pressed('camera') ?? false) || services.tryGet('ui')?.menuOpen;
    if (touched && this.#quiet > 0) {
      this.#quiet = 0;
      this.#lookAgain();
    } else if (busy && !this.#before) this.#quiet = Math.min(this.#quiet, DREAMY_AFTER - 4);
    else if (this.#quiet > DREAMY_AFTER) this.watch();
  }

  end(): void {
    this.#lookAgain();
    if (this.#loud) this.#ctx.services.tryGet('audio')?.setBusVolume('music', 1);
    this.#loud = false;
  }
}
