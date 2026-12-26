import type { LocalText, UiService } from '@contracts';
import '@contracts/ext/ui.ts';
import type { Banner } from './messages.ts';

export interface Box {
  /** The same message came again. */
  repeat(times: number): void;
  remove(): void;
}

function el(tag: string, className: string, ...children: Node[]): HTMLElement {
  const e = document.createElement(tag);
  e.className = className;
  e.append(...children);
  return e;
}

/** Plays the leaving animation, then takes the element away. */
function leave(e: HTMLElement): void {
  e.classList.add('leaving');
  setTimeout(() => e.remove(), 320);
}

/** An icon name of the `ui` module, or any short text such as an emoji of an item. */
function sign(name: string): HTMLElement {
  if (/^[a-z][a-z-]*$/.test(name)) {
    const i = el('i', 'ui-icon');
    i.dataset.icon = name;
    return i;
  }
  const s = el('span', 'note-emoji');
  s.textContent = name;
  return s;
}

export function drawToast(ui: UiService, text: LocalText, icon?: string): Box {
  const line = el('span', 'note-text'), times = el('b', 'note-times');
  ui.write(line, text);
  const box = el('div', 'note ui-panel', ...(icon ? [sign(icon)] : []), line, times);
  box.setAttribute('role', 'status');
  // On a phone the thumb of the stick lies below the radar.
  ui.dock(document.querySelector('#ui[data-device="touch"]') ? 'top-left' : 'bottom-left', box, 50);
  return {
    repeat(n) {
      times.textContent = `×${n}`;
      box.animate([{ transform: 'scale(1.04)' }, { transform: 'none' }], 180);
    },
    remove: () => leave(box),
  };
}

export function drawHelp(ui: UiService, text: LocalText): Box {
  const line = el('p', '');
  ui.write(line, text);
  const box = el('div', 'note-help ui-panel', line);
  box.setAttribute('role', 'status');
  ui.dock('top-left', box, 20);
  return { repeat() {}, remove: () => leave(box) };
}

export function drawBanner(ui: UiService, banner: Banner): Box {
  const name = el('div', 'banner-text ui-name');
  ui.write(name, banner.text);
  const box = el('div', `banner banner-${banner.style}`, name);
  if (banner.subtitle) {
    const small = el('div', 'banner-small');
    ui.write(small, banner.subtitle);
    box.append(small);
  }
  box.setAttribute('role', 'status');
  ui.mount('hud', box);
  return { repeat() {}, remove: () => leave(box) };
}
