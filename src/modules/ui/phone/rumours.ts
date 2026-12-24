import type { GameContext } from '@contracts';
import '@contracts/ext/cheats.ts';

/** Cheat codes the player has heard of: every find and every finished job loosens another tongue. */
export class Rumours {
  readonly #ctx: GameContext;
  known: string[] = [];

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  get total(): number {
    return this.#ctx.services.tryGet('cheats')?.all.length ?? 0;
  }

  /** Writes a code down; false when it is already in the notes. */
  note(code: string): boolean {
    if (this.known.includes(code)) return false;
    this.known.push(code);
    return true;
  }

  /** A code the player does not know yet, null when there is none left. */
  hear(): string | null {
    const all = this.#ctx.services.tryGet('cheats')?.all.filter((c) => !this.known.includes(c.code)) ?? [];
    if (!all.length) return null;
    const { code } = this.#ctx.rng(`rumour/${this.known.length}`).pick(all);
    this.note(code);
    return code;
  }
}
