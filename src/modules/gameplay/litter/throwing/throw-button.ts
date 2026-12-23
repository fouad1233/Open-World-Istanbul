import '../litter.css';
import type { InputService, Unsubscribe, UiService } from '@contracts';
import '@contracts/ext/ui.ts';
import type { Thrower } from './thrower.ts';

/** With keys and gamepad the line is only a reminder and goes away again, seconds. */
const REMIND = 7;

/** `R  Fırlat: Simit kâğıdı`. On a touch screen it stays and is the button: hold, look around, let go. */
export class ThrowButton {
  readonly #element = document.createElement('button');
  readonly #off: Unsubscribe;
  readonly #ui: UiService;
  readonly #input: InputService | undefined;
  #shown: string | null = null;
  #since = 0;

  constructor(ui: UiService, input: InputService | undefined) {
    this.#ui = ui;
    this.#input = input;
    const e = this.#element;
    e.type = 'button';
    e.tabIndex = -1;
    e.className = 'litter-throw ui-hit';
    e.hidden = true;
    const press = (down: boolean) => (event: PointerEvent): void => {
      event.preventDefault();
      if (down) e.setPointerCapture(event.pointerId);
      input?.inject('litter', down ? { actions: { reload: true } } : null);
    };
    e.addEventListener('pointerdown', press(true));
    e.addEventListener('pointerup', press(false));
    e.addEventListener('pointercancel', press(false));
    this.#off = ui.dock('bottom-right', e, 40);
  }

  update(dt: number, choice: string | null, thrower: Thrower, name: (item: string) => { tr: string; en: string } | undefined): void {
    this.#since += dt;
    const key = choice && `${choice}/${thrower.gullsNear}`;
    if (key !== this.#shown) {
      this.#shown = key;
      this.#since = 0;
      const text = choice && name(choice);
      if (text) this.#ui.write(this.#element, thrower.gullsNear && choice !== null && thrower.feeds(choice) ? { tr: `{reload} Martılara at: ${text.tr}`, en: `{reload} Feed the gulls: ${text.en}` } : { tr: `{reload} Fırlat: ${text.tr}`, en: `{reload} Throw: ${text.en}` });
      else this.#shown = null;
    }
    const hidden = !this.#shown || (!thrower.aiming && this.#input?.device !== 'touch' && this.#since > REMIND);
    if (this.#element.hidden === hidden) return;
    this.#element.hidden = hidden;
    // The finger may still be on it when it goes.
    if (hidden) this.#input?.inject('litter', null);
  }

  dispose(): void {
    this.#input?.inject('litter', null);
    this.#off();
    this.#element.remove();
  }
}
