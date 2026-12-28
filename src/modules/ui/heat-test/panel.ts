import type { UiService } from '@contracts';
import '@contracts/ext/ui.ts';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  e.append(...children);
  return e;
}

const clock = (s: number): string => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** The strip on top while the car drives: time, speed, and the way out. */
export class Panel {
  readonly root: HTMLElement;
  readonly #ui: UiService;
  readonly #time = el('span', 'ui-number');
  readonly #note = el('span', 'heat-note');
  readonly #bar = el('i');
  #said = '';

  constructor(ui: UiService, stop: () => void) {
    this.#ui = ui;
    const title = el('b'), button = el('button', 'ui-button');
    ui.write(title, { tr: 'Isı testi', en: 'Heat test' });
    ui.write(button, { tr: 'Durdur', en: 'Stop' });
    button.addEventListener('click', stop);
    this.root = el('div', 'heat-strip ui-panel ui-hit', el('div', 'heat-words', title, this.#time, this.#note), button, el('div', 'heat-bar', this.#bar));
    this.root.addEventListener('ui:cancel', stop);
  }

  show(seconds: number, planned: number, fps: number, waits: boolean): void {
    const said = `${clock(seconds)}|${Math.round(fps)}|${waits}`;
    if (said === this.#said) return;
    this.#said = said;
    this.#time.textContent = `${clock(seconds)} / ${clock(planned)}`;
    this.#bar.style.scale = `${Math.min(1, seconds / planned)} 1`;
    const { t } = this.#ui, speed = Math.round(fps);
    this.#note.textContent = t.call(this.#ui, waits ? { tr: 'Oyun penceresine dönünce sürer', en: 'Goes on when you return to the game' } : speed ? { tr: `Saniyede ${speed} kare`, en: `${speed} pictures a second` } : { tr: 'Yola çıkıyor', en: 'Setting off' });
  }
}
