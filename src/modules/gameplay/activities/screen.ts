import type { GameContext, LocalText, UiService } from '@contracts';
import type { ActivityDef, ActivityFrame } from '@contracts/ext/activities.ts';
import '@contracts/ext/ui.ts';
import type { Keys } from './keys.ts';
import { Pen } from './pen.ts';

/** What a session shows. The tests have one without a page. */
export interface Screen {
  line(text: LocalText | null): void;
  button(text: LocalText | null): void;
  words(text: LocalText, seconds: number, speaker?: LocalText): void;
  toast(text: LocalText): void;
  paint(dt: number, draw: ((f: ActivityFrame) => void) | null): void;
  dispose(): void;
}

export type MakeScreen = (ctx: GameContext, def: ActivityDef, keys: Keys) => Screen;

const element = (className: string, parent?: HTMLElement): HTMLElement => {
  const e = document.createElement('div');
  e.className = className;
  parent?.append(e);
  return e;
};

/** Title and lesson on top, the picture over the whole window, one large button below. */
export class PageScreen implements Screen {
  readonly #ui: UiService;
  readonly #root = element('act');
  readonly #canvas = document.createElement('canvas');
  readonly #head: HTMLElement;
  readonly #line: HTMLElement;
  readonly #foot: HTMLElement;
  readonly #button: HTMLElement;
  readonly #words: HTMLElement;
  readonly #toast: HTMLElement;
  readonly #pen: Pen | null;
  readonly #off: Array<() => void> = [];
  /** Menus and the seat know different keys for the same thing. */
  readonly #key: 'confirm' | 'interact';
  #ratio = 0;
  #wordsLeft = 0;
  #toastLeft = 0;
  #blank = true;

  constructor(ctx: GameContext, def: ActivityDef, keys: Keys) {
    const ui = (this.#ui = ctx.services.get('ui')), root = this.#root;
    this.#key = def.mode === 'board' ? 'confirm' : 'interact';
    root.dataset.mode = def.mode;
    root.dataset.id = def.id;
    root.append(this.#canvas);
    this.#head = element('act-head', root);
    const title = element('act-title ui-name', this.#head), hint = element('act-hint', this.#head);
    ui.write(title, def.title);
    ui.write(hint, def.hint);
    this.#line = element('act-line ui-number', this.#head);
    this.#toast = element('act-toast ui-name', root);
    this.#foot = element('act-foot', root);
    this.#words = element('act-words', this.#foot);
    const row = element('act-row', this.#foot);
    // Not <button>: the focus navigation of the ui module would take the arrow keys away from the game.
    this.#button = element('act-button act-main ui-button ui-hit', row);
    const leave = element('act-button ui-button ui-hit', row);
    ui.write(leave, def.mode === 'free' ? { tr: 'Bitir {skip}', en: 'Finish {skip}' } : { tr: 'Bırak {cancel}', en: 'Leave {cancel}' });
    for (const b of [this.#button, leave]) b.setAttribute('role', 'button');
    this.line(null);
    this.button(null);

    const press = (e: Event): void => (e.preventDefault(), e.stopPropagation(), keys.press());
    this.#button.addEventListener('pointerdown', press);
    for (const type of ['pointerup', 'pointerleave', 'pointercancel']) this.#button.addEventListener(type, () => keys.release());
    leave.addEventListener('click', () => keys.askLeave());
    root.addEventListener('ui:cancel', () => keys.askLeave());
    if (def.mode !== 'free') {
      const c = this.#canvas;
      c.classList.add('ui-hit');
      c.addEventListener('pointerdown', (e) => {
        c.setPointerCapture(e.pointerId);
        keys.pointerDown(e.clientX, e.clientY);
      });
      c.addEventListener('pointermove', (e) => keys.pointerMove(e.clientX, e.clientY));
      for (const type of ['pointerup', 'pointercancel']) c.addEventListener(type, () => keys.pointerUp());
      ui.hudVisible = false;
      this.#off.push(() => (ui.hudVisible = true));
    }
    const g = this.#canvas.getContext('2d');
    this.#pen = g && new Pen(g, (text) => ui.t(text));
    this.#off.push(ui.mount(def.mode === 'free' ? 'hud' : 'menu', root));
    if (def.mode === 'board') this.#off.push(ui.openMenu(`activity-${def.id}`, { pause: false }));
  }

  line(text: LocalText | null): void {
    this.#line.hidden = !text;
    if (text) this.#ui.write(this.#line, text);
  }

  button(text: LocalText | null): void {
    this.#button.hidden = !text;
    if (text) this.#ui.write(this.#button, { tr: `${text.tr} {${this.#key}}`, en: `${text.en} {${this.#key}}` });
  }

  words(text: LocalText, seconds: number, speaker?: LocalText): void {
    const both = (k: 'tr' | 'en'): string => (speaker ? `${speaker[k]}: ${text[k]}` : `“${text[k]}”`);
    this.#ui.write(this.#words, { tr: both('tr'), en: both('en') });
    this.#words.classList.add('on');
    this.#wordsLeft = seconds;
  }

  toast(text: LocalText): void {
    this.#ui.write(this.#toast, text);
    this.#toast.classList.remove('on');
    void this.#toast.offsetWidth;
    this.#toast.classList.add('on');
    this.#toastLeft = 1.7;
  }

  paint(dt: number, draw: ((f: ActivityFrame) => void) | null): void {
    if (this.#wordsLeft > 0 && (this.#wordsLeft -= dt) <= 0) this.#words.classList.remove('on');
    if (this.#toastLeft > 0 && (this.#toastLeft -= dt) <= 0) this.#toast.classList.remove('on');
    const pen = this.#pen, c = this.#canvas;
    if (!pen || (!draw && this.#blank)) return;
    const w = window.innerWidth, h = window.innerHeight, ratio = Math.min(2, window.devicePixelRatio || 1);
    if (w !== pen.w || h !== pen.h || ratio !== this.#ratio) {
      Object.assign(pen, { w, h });
      this.#ratio = ratio;
      c.width = Math.round(w * ratio);
      c.height = Math.round(h * ratio);
    }
    pen.g.setTransform(ratio, 0, 0, ratio, 0, 0);
    pen.g.clearRect(0, 0, w, h);
    this.#blank = !draw;
    if (!draw) return;
    const head = this.#head, foot = this.#foot, side = Math.min(28, w * 0.03);
    // Title and buttons stand beside the picture on low screens, see the end of screen.css.
    if (h <= 480 && w >= h * 1.5) Object.assign(pen.free, { x: head.offsetLeft + head.offsetWidth + 10, y: 10, w: foot.offsetLeft - head.offsetLeft - head.offsetWidth - 20, h: h - 20 });
    else Object.assign(pen.free, { x: side, y: head.offsetTop + head.offsetHeight + 10, w: w - 2 * side, h: Math.max(80, foot.offsetTop - head.offsetTop - head.offsetHeight - 20) });
    pen.t += dt;
    pen.dt = dt;
    draw(pen);
  }

  dispose(): void {
    for (const off of this.#off) off();
  }
}
