import type { GameContext, UiService } from '@contracts';
import type { CameraService, CombatService, EconomyService, InputService, InteractionService, PlayerService, RadioService, RoadGraphService, WantedService } from '@contracts';
import '@contracts/ext/ui.ts';

/** Services a part may show; every one of them may be missing. */
export interface HudWorld {
  readonly ctx: GameContext;
  readonly ui: UiService;
  readonly player?: PlayerService;
  readonly camera?: CameraService;
  readonly input?: InputService;
  readonly economy?: EconomyService;
  readonly wanted?: WantedService;
  readonly combat?: CombatService;
  readonly interaction?: InteractionService;
  readonly radio?: RadioService;
  readonly roads?: RoadGraphService;
}

/** One piece of the display. `update` may only touch the DOM when a shown value really changed. */
export interface HudPart {
  /** `keep` = everything stays visible (setting "always"). */
  update(dt: number, keep: boolean): void;
  /** Language or units changed: write everything again. */
  refresh?(): void;
  dispose?(): void;
}

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = className;
  e.append(...children);
  return e;
}

/** `<i class="ui-icon">`, see the `ui` module. */
export function icon(name: string): HTMLElement {
  const i = el('i', 'ui-icon');
  i.dataset.icon = name;
  return i;
}

/** Shows an element for some seconds and folds it away afterwards. */
export class Fader {
  readonly element: HTMLElement;
  #left = 0;
  #shown = false;

  constructor(content: HTMLElement) {
    this.element = el('div', 'hud-fold hud-off', el('div', 'hud-fold-in', content));
  }

  get shown(): boolean {
    return this.#shown;
  }

  show(seconds: number): void {
    this.#left = Math.max(this.#left, seconds);
  }

  hide(): void {
    this.#left = 0;
  }

  /** `hold` keeps it on the screen without using up the time. */
  update(dt: number, hold = false): void {
    if (!hold && this.#left > 0) this.#left -= dt;
    const shown = hold || this.#left > 0;
    if (shown === this.#shown) return;
    this.#shown = shown;
    this.element.classList.toggle('hud-off', !shown);
  }
}
