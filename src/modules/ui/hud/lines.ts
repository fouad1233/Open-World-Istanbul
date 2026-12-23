import type { Interactable, LocalText, Unsubscribe } from '@contracts';
import { readingTime } from './numbers.ts';
import { el, Fader, type HudPart, type HudWorld } from './part.ts';

/** What the interact key does here. With touch controls the line itself is the button. */
export class Prompt implements HudPart {
  readonly #world: HudWorld;
  readonly #line = el('span');
  readonly #hold = el('i', 'hud-prompt-hold');
  readonly #button = el('button', 'hud-prompt ui-panel', this.#line, this.#hold);
  readonly #fader = new Fader(this.#button);
  #current: Interactable | null = null;
  #text = '';
  #poll = 0;
  #held = 0;
  #shownHold = 0;

  constructor(world: HudWorld) {
    this.#world = world;
    this.#button.tabIndex = -1;
    world.ui.dock('bottom', this.#fader.element, 30);
    const press = (down: boolean) => (e: Event): void => {
      e.preventDefault();
      world.input?.inject('hud-prompt', down ? { actions: { interact: true } } : null);
    };
    this.#button.addEventListener('pointerdown', press(true));
    for (const end of ['pointerup', 'pointercancel', 'pointerleave']) this.#button.addEventListener(end, press(false));
  }

  update(dt: number): void {
    const { interaction, input, ui } = this.#world;
    const now = interaction?.current ?? null;
    // The text may be a function (prices, on/off); asking a few times per second is enough.
    if (now !== this.#current || (now && (this.#poll += dt) > 0.25)) {
      this.#poll = 0;
      if (now !== this.#current) this.#held = 0;
      this.#current = now;
      if (now) this.#write(typeof now.prompt === 'function' ? now.prompt() : now.prompt);
    }
    const need = now?.hold ?? 0;
    this.#held = need && input?.down('interact') ? this.#held + dt : 0;
    const ratio = need ? Math.min(1, this.#held / need) : 0;
    if (ratio !== this.#shownHold) this.#hold.style.transform = `scaleX(${(this.#shownHold = ratio)})`;
    this.#fader.update(dt, now !== null && !ui.menuOpen);
  }

  #write(text: LocalText): void {
    if (this.#text === text.tr) return;
    this.#text = text.tr;
    this.#world.ui.write(this.#line, { tr: `{interact} ${text.tr}`, en: `{interact} ${text.en}` });
  }
}

/** The current task, upper left; stays until it changes. */
export class Objective implements HudPart {
  readonly #fader: Fader;
  readonly #off: Unsubscribe;
  #active = false;

  constructor(world: HudWorld) {
    const line = el('span');
    const root = el('div', 'hud-objective ui-bare', line);
    this.#fader = new Fader(root);
    world.ui.dock('top-left', this.#fader.element, 10);
    this.#off = world.ctx.events.on('ui:objective', ({ text }) => {
      this.#active = text !== null;
      if (!text) return;
      world.ui.write(line, text);
      root.animate([{ transform: 'translateX(-1em)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 350, easing: 'ease-out' });
    });
  }

  update(dt: number): void {
    this.#fader.update(dt, this.#active);
  }

  dispose(): void {
    this.#off();
  }
}

/** Spoken lines at the lower edge; a new line replaces the old one. */
export class Subtitles implements HudPart {
  readonly #fader: Fader;
  readonly #off: Unsubscribe;

  constructor(world: HudWorld) {
    const { ui, ctx } = world;
    const who = el('b'), line = el('span');
    this.#fader = new Fader(el('p', 'hud-subtitle ui-bare', who, line));
    ui.dock('bottom', this.#fader.element, 10);
    this.#off = ctx.events.on('ui:subtitle', ({ speaker, text, seconds }) => {
      if (!ctx.settings.get('subtitles')) return;
      who.textContent = speaker ? `${speaker}: ` : '';
      ui.write(line, text);
      this.#fader.hide();
      this.#fader.show(seconds ?? readingTime(ui.t(text)));
    });
  }

  update(dt: number): void {
    this.#fader.update(dt);
  }

  dispose(): void {
    this.#off();
  }
}
