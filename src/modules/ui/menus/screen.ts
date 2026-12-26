import type { GameContext, LocalText, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/menus.ts';
import type { MenuPage } from '@contracts/ext/menus.ts';
import { byTouch, el, icon, say } from './dom.ts';

export interface MenuEntry {
  id: string;
  title: LocalText;
  icon: string;
  order: number;
  /** Quiet second line. */
  note?: LocalText;
  /** The game goes on from here: phones go to full screen with this tap. */
  plays?: boolean;
  /** Opens a page on the stage... */
  page?: MenuPage;
  /** ...or does something. The button is passed so that it can show what happened. */
  run?(button: HTMLButtonElement): void;
}

/**
 * One menu: a list on the left, the chosen page on the right. On narrow screens the page covers the list.
 * Start screen and pause menu are the same class with different entries.
 */
export class MenuScreen {
  readonly root: HTMLElement;
  readonly #ui: UiService;
  readonly #buttons = new Map<string, HTMLButtonElement>();
  readonly #stage = el('section', 'menu-stage ui-panel');
  readonly #title = el('h2', 'ui-name');
  readonly #body = el('div', 'menu-body');
  readonly #entries: readonly MenuEntry[];
  readonly #leave: () => void;
  #cleanUp: Unsubscribe | void = undefined;
  #page: string | null = null;

  constructor(ctx: GameContext, kind: 'start' | 'pause', entries: readonly MenuEntry[], leave: () => void, head: HTMLElement, foot: HTMLElement) {
    this.#ui = ctx.services.get('ui');
    this.#entries = [...entries].sort((a, b) => a.order - b.order);
    this.#leave = leave;
    const list = el('nav', 'menu-list');
    for (const entry of this.#entries) list.append(this.#item(entry));
    const back = el('button', 'menu-back', icon('back'), say(this.#ui, 'span', '', { tr: 'Geri', en: 'Back' }));
    back.addEventListener('click', () => this.back());
    this.#body.dataset.scroll = '';
    this.#stage.append(el('header', 'menu-stage-head', back, this.#title), this.#body);
    this.root = el('div', `menu menu-${kind} ui-hit`, el('div', 'menu-rail', head, list, foot), this.#stage);
    this.#stage.hidden = true;

    this.root.addEventListener('ui:cancel', () => this.back());
    // One highlight only: the mouse moves the same focus as the keys.
    this.root.addEventListener('pointerover', (e) => {
      if (e.pointerType !== 'mouse') return;
      (e.target as Element).closest<HTMLElement>('button:not(:disabled), input')?.focus({ preventScroll: true });
    });
  }

  #item(entry: MenuEntry): HTMLButtonElement {
    const words = el('span', 'menu-item-words', say(this.#ui, 'span', 'menu-item-title', entry.title));
    if (entry.note) words.append(say(this.#ui, 'span', 'menu-item-note', entry.note));
    const button = el('button', 'menu-item', icon(entry.icon), words);
    if (entry.plays) button.dataset.fullscreen = '';
    button.addEventListener('click', () => {
      if (entry.page) this.show(entry.id, true);
      else entry.run?.(button);
    });
    this.#buttons.set(entry.id, button);
    return button;
  }

  focusFirst(): void {
    this.#buttons.values().next().value?.focus({ preventScroll: true });
  }

  /** `enter` = the player went there; otherwise the page only fills the empty stage of a wide screen. */
  show(id: string, enter: boolean): void {
    const entry = this.#entries.find((e) => e.id === id);
    if (!entry?.page) return;
    if (this.#page !== id) {
      this.#close();
      this.#page = id;
      this.#stage.hidden = false;
      this.#stage.classList.toggle('bleed', entry.page.bleed === true);
      this.#ui.write(this.#title, entry.page.title);
      this.#body.scrollTop = 0;
      this.#cleanUp = entry.page.open(this.#body);
      this.#buttons.get(id)?.setAttribute('aria-current', 'true');
    }
    if (enter) {
      this.root.dataset.entered = '';
      // On a phone the focus of a search field would open the keyboard over half of the screen.
      if (!byTouch()) this.#body.querySelector<HTMLElement>('[aria-current="true"], button:not(:disabled), input, [tabindex="0"]')?.focus({ preventScroll: true });
    }
  }

  /** From the page to the list, from the list out of the menu. */
  back(): void {
    const inside = 'entered' in this.root.dataset || this.#stage.contains(document.activeElement);
    if (!inside) {
      this.#leave();
      return;
    }
    delete this.root.dataset.entered;
    this.#buttons.get(this.#page ?? '')?.focus({ preventScroll: true });
  }

  #close(): void {
    this.#cleanUp?.();
    this.#cleanUp = undefined;
    this.#body.replaceChildren();
    this.#buttons.get(this.#page ?? '')?.removeAttribute('aria-current');
    this.#page = null;
  }

  dispose(): void {
    this.#close();
    this.root.remove();
  }
}
