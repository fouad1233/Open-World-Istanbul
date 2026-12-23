import type { Unsubscribe } from '@contracts';
import { readingTime } from './numbers.ts';
import { el, Fader, type HudPart, type HudWorld } from './part.ts';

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
    // Above the prompt of the interaction module.
    ui.dock('bottom', this.#fader.element, 30);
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
