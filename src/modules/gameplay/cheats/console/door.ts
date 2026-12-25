import type { GameContext, Unsubscribe } from '@contracts';
import type { Cheats } from '../cheats.ts';
import { consolePage } from './page.ts';

/** Decides whether the list of codes is in the pause menu: always with touch or a gamepad, otherwise after the first code. */
export class ConsoleDoor {
  readonly #ctx: GameContext;
  readonly #cheats: Cheats;
  readonly #off: Unsubscribe;
  #page: Unsubscribe | null = null;

  constructor(ctx: GameContext, cheats: Cheats) {
    this.#ctx = ctx;
    this.#cheats = cheats;
    this.#off = ctx.events.on('cheat:used', () => {
      if (ctx.settings.get('cheatConsole') === undefined) ctx.settings.set('cheatConsole', true);
    });
  }

  get open(): boolean {
    return this.#page !== null;
  }

  update(): void {
    const { services, settings } = this.#ctx, menus = services.tryGet('menus'), wanted = settings.get('cheatConsole') ?? services.get('input').device !== 'keyboard';
    if (!menus || !services.has('ui') || wanted === this.open) return;
    if (wanted) this.#page = menus.addPage(consolePage(this.#ctx, this.#cheats));
    else this.#close();
  }

  #close(): void {
    this.#page?.();
    this.#page = null;
  }

  dispose(): void {
    this.#off();
    this.#close();
  }
}
