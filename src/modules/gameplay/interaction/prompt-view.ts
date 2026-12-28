import type { GameContext, Interactable, LocalText, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/ui.ts';
import '@contracts/ext/interaction.ts';
import '@contracts/ext/boarding.ts';

/** Texts may carry live numbers (a price, a countdown): asked again this often. */
const REREAD_SECONDS = 0.25;
const HOLD_HINT: LocalText = { tr: 'basılı tut', en: 'hold' };

/**
 * The prompt at the lower middle: key of the current device with the ring around it, what will happen, a quieter second
 * line. Its place is kept free so that nothing jumps when it comes and goes. On a touch screen the whole prompt is the button.
 */
export class PromptView {
  readonly #ctx: GameContext;
  readonly #ui: UiService;
  readonly #root = document.createElement('div');
  readonly #key = document.createElement('span');
  readonly #cap = document.createElement('span');
  readonly #text = document.createElement('span');
  readonly #detail = document.createElement('span');
  readonly #off: Unsubscribe[] = [];
  #item: Interactable | null = null;
  #shown = '';
  #progress = 0;
  #age = 0;

  constructor(ctx: GameContext, ui: UiService) {
    this.#ctx = ctx;
    this.#ui = ui;
    this.#root.className = 'ix-prompt ui-hit';
    this.#key.className = 'ix-prompt-key';
    const words = document.createElement('span');
    const tap = document.createElement('i');
    tap.className = 'ui-icon';
    tap.dataset.icon = 'tap';
    this.#key.append(this.#cap, tap);
    words.className = 'ix-prompt-words';
    this.#text.className = 'ix-prompt-text';
    this.#detail.className = 'ix-prompt-detail';
    words.append(this.#text, this.#detail);
    this.#root.append(this.#key, words);
    // Closest to the edge: subtitles stack above it.
    this.#off.push(ui.dock('bottom', this.#root, 5));

    const press = (down: boolean) => (e: Event) => {
      if (down && !this.#item) return;
      e.preventDefault();
      ctx.services.tryGet('input')?.inject('interaction', down ? { actions: { [this.#item?.key ?? 'interact']: true } } : null);
    };
    this.#root.addEventListener('pointerdown', press(true));
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) this.#root.addEventListener(type, press(false));
    this.#off.push(() => ctx.services.tryGet('input')?.inject('interaction', null));
  }

  update(dt: number, item: Interactable | null, progress: number): void {
    if (item !== this.#item) {
      // The words stay while the prompt fades out.
      if (!item) this.#ctx.services.tryGet('input')?.inject('interaction', null);
      this.#item = item;
      this.#root.toggleAttribute('data-on', item !== null);
      this.#age = Infinity;
    }
    this.#age += dt;
    if (item && this.#age >= REREAD_SECONDS) {
      this.#age = 0;
      this.#write(item);
    }
    if (progress !== this.#progress) {
      this.#progress = progress;
      this.#root.style.setProperty('--ix-hold', progress.toFixed(3));
    }
  }

  #write(item: Interactable): void {
    const text = read(item.prompt), detail = item.detail ? read(item.detail) : item.hold ? HOLD_HINT : null;
    const cap = `{${item.key ?? 'interact'}}`, key = `${cap}\n${text.tr}\n${text.en}\n${detail?.tr}\n${detail?.en}`;
    this.#root.toggleAttribute('data-hold', (item.hold ?? 0) > 0);
    if (key === this.#shown) return;
    this.#shown = key;
    this.#ui.write(this.#cap, { tr: cap, en: cap });
    this.#ui.write(this.#text, text);
    this.#detail.hidden = !detail;
    if (detail) this.#ui.write(this.#detail, detail);
  }

  dispose(): void {
    for (const off of this.#off) off();
  }
}

function read(text: LocalText | (() => LocalText)): LocalText {
  return typeof text === 'function' ? text() : text;
}
