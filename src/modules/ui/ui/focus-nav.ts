import type { ActionId, InputService } from '@contracts';
import { nextInDirection, type Direction } from './spatial.ts';

const FOCUSABLE = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea, [tabindex="0"]';
const KEYS: Record<string, Direction> = {
  ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right',
};
const DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right'];
const REPEAT_AFTER = 0.38, REPEAT_EVERY = 0.09;

const isTextField = (e: Element | null): boolean => e instanceof HTMLTextAreaElement || (e instanceof HTMLInputElement && !['range', 'checkbox', 'button', 'radio'].includes(e.type));
const seen = (e: HTMLElement): boolean => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden';

/**
 * Moves the focus through whatever menu is on top, for keyboard and gamepad. Menus only need ordinary
 * buttons and inputs. Two events let them take part:
 *  - `ui:adjust` (detail = direction) on the focused control; `preventDefault()` keeps the focus there,
 *  - `ui:cancel` when the player wants to go back (Escape, Backspace, B).
 */
export class FocusNav {
  readonly #layers: readonly HTMLElement[];
  readonly #input: () => InputService | undefined;
  #held: Direction | null = null;
  #timer = 0;
  #openedAt = 0;

  /** Layers from top to bottom. */
  constructor(layers: readonly HTMLElement[], input: () => InputService | undefined) {
    this.#layers = layers;
    this.#input = input;
  }

  /** Call when the first menu opens: the Escape that opened it must not close it again. */
  opened(): void {
    this.#openedAt = performance.now();
    this.#held = null;
  }

  /** The topmost menu that has something to focus. */
  #scope(): { root: HTMLElement; items: HTMLElement[] } | null {
    for (const layer of this.#layers) {
      for (let root = layer.lastElementChild; root; root = root.previousElementSibling) {
        const items = [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(seen);
        if (items.length) return { root: root as HTMLElement, items };
      }
    }
    return null;
  }

  onKeyDown(e: KeyboardEvent): void {
    // Somebody waits for a raw key: key rebinding marks itself so.
    if (e.defaultPrevented || document.querySelector('[data-capture-keys]')) return;
    if (e.code === 'Escape' || (e.code === 'Backspace' && !isTextField(document.activeElement))) {
      e.preventDefault();
      if (performance.now() - this.#openedAt > 250) this.back();
      return;
    }
    if (['Enter', 'NumpadEnter', 'Space'].includes(e.code) && document.activeElement === document.body) this.move('down');
    const direction = KEYS[e.code];
    if (!direction || e.ctrlKey || e.altKey || e.metaKey) return;
    if (isTextField(document.activeElement) && direction !== 'up' && direction !== 'down') return;
    if (isTextField(document.activeElement) && !e.code.startsWith('Arrow')) return;
    e.preventDefault();
    this.move(direction);
  }

  /** The keyboard comes through DOM events; only the gamepad has to be asked. */
  update(dt: number): void {
    const input = this.#input();
    if (input?.device !== 'gamepad') return;
    if (input.pressed('confirm')) this.#activate();
    if (input.pressed('cancel')) this.back();
    const now = DIRECTIONS.find((d) => input.down(d satisfies ActionId)) ?? null;
    if (now !== this.#held) {
      this.#held = now;
      this.#timer = REPEAT_AFTER;
      if (now) this.move(now);
    } else if (now && (this.#timer -= dt) <= 0) {
      this.#timer = REPEAT_EVERY;
      this.move(now);
    }
  }

  move(direction: Direction): void {
    const scope = this.#scope();
    if (!scope) return;
    const active = scope.items.find((e) => e === document.activeElement);
    if (!active) {
      this.#focus(scope.items.find((e) => e.matches('[aria-current="true"], [data-first]')) ?? scope.items[0]!);
      return;
    }
    if (!active.dispatchEvent(new CustomEvent('ui:adjust', { detail: direction, bubbles: true, cancelable: true }))) return;
    if (active instanceof HTMLInputElement && active.type === 'range' && (direction === 'left' || direction === 'right')) {
      if (direction === 'left') active.stepDown();
      else active.stepUp();
      active.dispatchEvent(new Event('input', { bubbles: true }));
      return;
    }
    const others = scope.items.filter((e) => e !== active);
    const i = nextInDirection(active.getBoundingClientRect(), others.map((e) => e.getBoundingClientRect()), direction);
    if (i >= 0) this.#focus(others[i]!);
  }

  #focus(e: HTMLElement): void {
    e.focus({ preventScroll: true });
    e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  #activate(): void {
    const scope = this.#scope();
    const active = scope?.items.find((e) => e === document.activeElement);
    if (active) active.click();
    else if (scope) this.#focus(scope.items[0]!);
  }

  /** Closes the topmost menu, or goes one page back in it. */
  back(): void {
    const scope = this.#scope();
    if (!scope) return;
    const target = scope.root.contains(document.activeElement) ? document.activeElement! : scope.root;
    target.dispatchEvent(new CustomEvent('ui:cancel', { bubbles: true, cancelable: true }));
  }
}
