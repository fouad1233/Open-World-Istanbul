import type { GameContext, LocalText, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/ui.ts';
import './panels.css';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  e.append(...children);
  return e;
}

/** Text that follows the language. */
export function say<K extends keyof HTMLElementTagNameMap>(ui: UiService, tag: K, className: string, text: LocalText): HTMLElementTagNameMap[K] {
  const e = el(tag, className);
  ui.write(e, text);
  return e;
}

export function button(ui: UiService, className: string, text: LocalText, press: () => void): HTMLButtonElement {
  const b = say(ui, 'button', `ui-button ${className}`, text);
  b.addEventListener('click', press);
  return b;
}

/** A labelled slider with its value beside it. */
export function slider(ui: UiService, name: LocalText, range: { min: number; max: number; step: number; value: number }, show: (v: number) => string, change: (v: number) => void): HTMLElement {
  const input = el('input'), value = el('output', 'ui-number', show(range.value));
  input.type = 'range';
  Object.assign(input, { min: String(range.min), max: String(range.max), step: String(range.step) });
  input.value = String(range.value);
  input.addEventListener('input', () => {
    value.textContent = show(input.valueAsNumber);
    change(input.valueAsNumber);
  });
  return el('label', 'home-slider', say(ui, 'span', '', name), value, input);
}

/** A panel at the side of the screen; the room stays visible and goes on. */
export class SidePanel {
  readonly root: HTMLElement;
  readonly body = el('div', 'home-body');
  readonly #ctx: GameContext;
  readonly #id: string;
  readonly #title = el('h1', 'ui-name');
  #off: Unsubscribe[] = [];
  #closed: (() => void) | null = null;

  constructor(ctx: GameContext, id: string) {
    this.#ctx = ctx;
    this.#id = id;
    const close = el('button', 'home-close', el('i', 'ui-icon'));
    close.firstElementChild!.setAttribute('data-icon', 'cross');
    close.addEventListener('click', () => this.close());
    this.root = el('section', `home-panel home-${id} ui-panel ui-hit`, el('header', 'home-head', this.#title, close), this.body);
    this.root.addEventListener('ui:cancel', () => this.close());
  }

  get isOpen(): boolean {
    return this.#off.length > 0;
  }

  get ui(): UiService | undefined {
    return this.#ctx.services.tryGet('ui');
  }

  open(title: LocalText, closed?: () => void): boolean {
    const { ui } = this;
    if (!ui) return false;
    ui.write(this.#title, title);
    this.#closed = closed ?? null;
    if (!this.isOpen) {
      this.#off = [ui.mount('menu', this.root), ui.openMenu(this.#id, { pause: false })];
      this.#ctx.services.tryGet('audio')?.play('ui.open', { bus: 'ui' });
    }
    return true;
  }

  /** New content; keeps the focus on the thing with the same `data-key`, otherwise takes the first button. */
  show(...content: HTMLElement[]): void {
    const key = (document.activeElement as HTMLElement | null)?.dataset.key, scroll = this.body.scrollTop;
    this.body.replaceChildren(...content);
    this.body.scrollTop = scroll;
    const same = key && this.body.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]:not(:disabled)`);
    (same || this.body.querySelector<HTMLElement>('button:not(:disabled), input'))?.focus({ preventScroll: true });
  }

  close(): void {
    if (!this.isOpen) return;
    const off = this.#off.splice(0);
    for (const f of off) f();
    this.root.remove();
    this.#ctx.services.tryGet('audio')?.play('ui.close', { bus: 'ui' });
    const closed = this.#closed;
    this.#closed = null;
    closed?.();
  }
}
