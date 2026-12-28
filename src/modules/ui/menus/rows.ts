import type { LocalText, UiService } from '@contracts';
import { el, icon, say } from './dom.ts';

/** One line of a settings page. `refresh` reads the value again after it was changed somewhere else. */
export interface Row {
  readonly root: HTMLElement;
  refresh(): void;
}

function words(ui: UiService, name: LocalText, hint?: LocalText): HTMLElement {
  const w = el('span', 'menu-row-words', say(ui, 'span', '', name));
  if (hint) w.append(say(ui, 'span', 'menu-row-hint', hint));
  return w;
}

const onAdjust = (root: HTMLElement, handler: (step: 1 | -1) => void): void =>
  root.addEventListener('ui:adjust', (e) => {
    const { detail } = e as CustomEvent<string>;
    if (detail !== 'left' && detail !== 'right') return;
    e.preventDefault();
    handler(detail === 'right' ? 1 : -1);
  });

export function toggleRow(ui: UiService, o: { name: LocalText; hint?: LocalText; get(): boolean; set(v: boolean): void }): Row {
  const root = el('button', 'menu-row', words(ui, o.name, o.hint), el('span', 'menu-switch', el('i')));
  root.setAttribute('role', 'switch');
  const refresh = (): void => root.setAttribute('aria-checked', String(o.get()));
  const set = (v: boolean): void => {
    o.set(v);
    refresh();
  };
  root.addEventListener('click', () => set(!o.get()));
  onAdjust(root, (step) => set(step > 0));
  refresh();
  return { root, refresh };
}

/** Starts something. Phones go to full screen with this tap, as with every entry that leads into the city. */
export function actionRow(ui: UiService, o: { name: LocalText; hint?: LocalText; run(): void }): Row {
  const root = el('button', 'menu-row', words(ui, o.name, o.hint), icon('play'));
  root.dataset.fullscreen = '';
  root.addEventListener('click', o.run);
  return { root, refresh: () => {} };
}

export function choiceRow<T>(ui: UiService, o: { name: LocalText; hint?: LocalText; options: ReadonlyArray<{ value: T; name: LocalText }>; get(): T; set(v: T): void }): Row {
  const value = el('span', 'menu-choice-value');
  const before = icon('back'), after = icon('next');
  const root = el('button', 'menu-row', words(ui, o.name, o.hint), el('span', 'menu-choice', before, value, after));
  const index = (): number => Math.max(0, o.options.findIndex((x) => x.value === o.get()));
  const refresh = (): void => ui.write(value, o.options[index()]!.name);
  const step = (by: 1 | -1): void => {
    o.set(o.options[(index() + by + o.options.length) % o.options.length]!.value);
    refresh();
  };
  root.addEventListener('click', (e) => step((e.target as Element).closest('i') === before ? -1 : 1));
  onAdjust(root, step);
  refresh();
  return { root, refresh };
}

export function sliderRow(ui: UiService, o: { name: LocalText; hint?: LocalText; min: number; max: number; step: number; format(v: number): string; get(): number; set(v: number): void }): Row {
  const input = el('input'), value = el('output', 'menu-slider-value ui-number');
  Object.assign(input, { type: 'range', min: String(o.min), max: String(o.max), step: String(o.step) });
  const show = (): void => {
    value.textContent = o.format(Number(input.value));
    input.style.setProperty('--fill', `${((Number(input.value) - o.min) / (o.max - o.min)) * 100}%`);
  };
  const refresh = (): void => {
    input.value = String(o.get());
    show();
  };
  input.addEventListener('input', () => {
    o.set(Number(input.value));
    show();
  });
  refresh();
  return { root: el('label', 'menu-row', words(ui, o.name, o.hint), el('span', 'menu-slider', input, value)), refresh };
}

/** Asks once more before something is lost: the first press changes the words, the second one does it. */
export function confirmPress(ui: UiService, target: HTMLElement, normal: LocalText, question: LocalText, run: () => void): void {
  if (target.dataset.sure !== undefined) {
    delete target.dataset.sure;
    ui.write(target, normal);
    run();
    return;
  }
  target.dataset.sure = '';
  ui.write(target, question);
  setTimeout(() => {
    if (target.dataset.sure === undefined) return;
    delete target.dataset.sure;
    ui.write(target, normal);
  }, 4000);
}
