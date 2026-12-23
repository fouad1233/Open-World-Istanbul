import type { LocalText, UiService } from '@contracts';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  e.append(...children);
  return e;
}

/** Text that follows the language. */
export function say<K extends keyof HTMLElementTagNameMap>(ui: UiService, tag: K, className: string, text: LocalText): HTMLElementTagNameMap[K] {
  const e = el(tag, className);
  ui.write(e, text);
  return e;
}

/** The markup comes from our own drawings only. */
export function picture(className: string, svg: string): HTMLElement {
  const e = el('span', className);
  e.innerHTML = svg;
  return e;
}

export function button(ui: UiService, className: string, key: string, text: LocalText, run: () => void): HTMLButtonElement {
  const b = el('button', `ui-button ${className}`, el('kbd', 'ui-key', key), say(ui, 'span', '', text));
  b.addEventListener('click', run);
  return b;
}
