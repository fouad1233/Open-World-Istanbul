import type { LocalText, UiService } from '@contracts';
import '@contracts/ext/ui.ts';

export function el<K extends keyof HTMLElementTagNameMap>(tag: K, name = '', ...children: Array<Node | string>): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (name) e.className = name;
  e.append(...children);
  return e;
}

/** Icons of the viewfinder, drawn with lines in the colour of the text. */
export const ICONS = {
  frame: '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/><circle cx="12" cy="12" r="3.2"/>',
  focus: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5 16 10M20 9.5l-7.500 1M18.500 17.500 14.500 11M12 20.500 8 14M4 14.500l7.500-1M5.500 6.500l4 6.500"/>',
  light: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M5.300 18.700 7 17M17 7l1.700-1.700"/>',
  look: '<circle cx="9" cy="9.500" r="5.500"/><circle cx="15" cy="9.500" r="5.500"/><circle cx="12" cy="15" r="5.500"/>',
  border: '<rect x="3.500" y="3.500" width="17" height="17" rx="1"/><rect x="7" y="7" width="10" height="8"/>',
  pose: '<circle cx="12" cy="5" r="2.300"/><path d="M12 8.500v6M5 6l7 4 7-4M8.500 21l3.500-6.500L15.500 21"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  save: '<path d="M12 4v11M7.500 11 12 15.500 16.500 11M5 20h14"/>',
  share: '<path d="M12 15V4M8 7.500 12 3.500l4 4M6 12v7.500h12V12"/>',
  star: '<path fill="currentColor" stroke="none" d="M12 1.800l3 6.500 7.100.8-5.300 4.800 1.500 7L12 17.300l-6.300 3.600 1.500-7L1.900 9.100 9 8.300z"/>',
} as const;

export function icon(name: keyof typeof ICONS): SVGSVGElement {
  const box = document.createElement('template');
  box.innerHTML = `<svg class="ph-icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;
  return box.content.firstElementChild as SVGSVGElement;
}

export interface SliderOptions { label: LocalText; min: number; max: number; step?: number; value: number; show(v: number): string; set(v: number): void }

export interface Slider { root: HTMLElement; put(value: number): void }

export function slider(ui: UiService, o: SliderOptions): Slider {
  const name = el('span'), number = el('b', 'ui-number'), input = el('input'), root = el('label', 'ph-slider', el('span', 'ph-slider-top', name, number), input);
  ui.write(name, o.label);
  Object.assign(input, { type: 'range', min: String(o.min), max: String(o.max), step: String(o.step ?? (o.max - o.min) / 200) });
  const paint = (v: number): void => {
    number.textContent = o.show(v);
    input.style.setProperty('--at', String((v - o.min) / (o.max - o.min)));
  };
  input.addEventListener('input', () => {
    paint(Number(input.value));
    o.set(Number(input.value));
  });
  const put = (v: number): void => {
    input.value = String(v);
    paint(v);
  };
  put(o.value);
  return { root, put };
}

/** One of several. */
export function chips<T extends { id: string; name: LocalText }>(ui: UiService, list: readonly T[], current: string, pick: (item: T) => void): HTMLElement {
  const root = el('div', 'ph-chips');
  const select = (id: string): void => root.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  for (const item of list) {
    const b = el('button', 'ph-chip');
    b.type = 'button';
    b.dataset.id = item.id;
    ui.write(b, item.name);
    b.addEventListener('click', () => {
      select(item.id);
      pick(item);
    });
    root.append(b);
  }
  select(current);
  return root;
}

export function toggle(ui: UiService, label: LocalText, value: boolean, set: (v: boolean) => void): HTMLElement {
  const b = el('button', 'ph-toggle'), name = el('span');
  b.type = 'button';
  ui.write(name, label);
  b.append(name, el('i'));
  b.setAttribute('aria-pressed', String(value));
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    set(on);
  });
  return b;
}
