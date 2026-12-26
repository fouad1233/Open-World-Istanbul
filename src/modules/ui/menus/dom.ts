import type { LocalText, UiService } from '@contracts';
import '@contracts/ext/ui.ts';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  e.append(...children);
  return e;
}

export function icon(name: string): HTMLElement {
  const i = el('i', 'ui-icon');
  i.dataset.icon = name;
  return i;
}

/** An element with text that follows the language. */
export function say<K extends keyof HTMLElementTagNameMap>(ui: UiService, tag: K, className: string, text: LocalText): HTMLElementTagNameMap[K] {
  const e = el(tag, className);
  ui.write(e, text);
  return e;
}

/** The player holds a phone or tablet: `ui` keeps the device of the last input on its root. */
export const byTouch = (): boolean => document.querySelector('#ui[data-device="touch"]') !== null;
