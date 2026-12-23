import type { GameContext, Unsubscribe } from '@contracts';
import '@contracts/ext/input.ts';
import type { Matcher } from './matcher.ts';

/** Keys of these actions would open something or walk off to a car in the middle of a code. */
const DISTURBING = ['map', 'inventory', 'photo', 'phone', 'enter-exit', 'interact', 'camera', 'emote', 'pause'];
const WALKING = /^[WASD]*$/;

/**
 * Listens to the letters of the keyboard. Walking goes on while a code is typed; only keys that open a panel or a car door are kept
 * from the game once at least two letters of a code are there. If the first letter has already opened something, it is closed at the end.
 */
export class Typing {
  readonly #ctx: GameContext;
  readonly #matcher: Matcher;
  readonly #found: (code: string) => void;
  readonly #off: Unsubscribe;
  /** A key that was not meant for us is being handed back. */
  #handsBack = false;
  #waits = false;
  /** A menu that was open before the first letter stays open. */
  #menuBefore = false;

  constructor(ctx: GameContext, matcher: Matcher, found: (code: string) => void) {
    this.#ctx = ctx;
    this.#matcher = matcher;
    this.#found = found;
    this.#off = ctx.services.get('input').onLetter((l) => this.#letter(l));
  }

  dispose(): void {
    this.#off();
  }

  get #menuOpen(): boolean {
    return this.#ctx.services.tryGet('ui')?.menuOpen ?? false;
  }

  #letter(letter: string): void {
    if (this.#handsBack) return;
    const now = performance.now() / 1000, m = this.#matcher;
    // The key acts in the next frame, so at the first letter this is still the state before it.
    if (!m.started(now)) this.#menuBefore = this.#menuOpen;
    if (this.#menuBefore) return;
    const code = m.letter(letter, now);
    if (code) {
      if (this.#menuOpen) window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }));
      this.#found(code);
    } else this.#guard(now);
  }

  /** Takes the next key away from the game if it continues the code and would disturb. */
  #guard(now: number): void {
    const input = this.#ctx.services.get('input'), start = this.#matcher.started(now);
    if (this.#waits || !input.capture || start.length < 2 || WALKING.test(start)) return;
    const next = this.#matcher.next(now), bindings = input.bindings();
    if (!DISTURBING.some((a) => bindings[a]?.some((k) => k.startsWith('Key') && next.has(k[3]!)))) return;
    this.#waits = true;
    void input.capture().then((key) => {
      this.#waits = false;
      // The letter itself has arrived by now: either it went on with the code or the player wanted something else.
      if (!key || this.#matcher.started(performance.now() / 1000).length > start.length || (key.startsWith('Key') && next.has(key[3]!))) return;
      this.#handsBack = true;
      if (/^(Key|Digit|Arrow|Space|Shift|Tab|Control)/.test(key)) window.dispatchEvent(new KeyboardEvent('keydown', { code: key, key: '', bubbles: true }));
      this.#handsBack = false;
    });
  }
}
