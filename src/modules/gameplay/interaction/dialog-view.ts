import type { GameContext } from '@contracts';
import type { DialogOptions } from '@contracts/ext/dialog.ts';
import type { ShowDialog } from './dialog-queue.ts';

/** The press that opened the dialog must not answer it. */
const DEAF_MS = 180;

/**
 * The panel at the lower middle: name plate, one text, numbered answers. Arrows, WASD, gamepad and Escape come from the
 * focus navigation of the `ui` module; the number keys and the interact key are handled here.
 */
export function dialogView(ctx: GameContext): ShowDialog {
  return (dialog: DialogOptions, done) => {
    const ui = ctx.services.tryGet('ui');
    if (!ui) {
      ctx.log('interaction').warn('no ui module: the dialog is closed without an answer');
      done(-1);
      return () => {};
    }
    const audio = ctx.services.tryGet('audio');
    const root = element('div', 'ix-dialog ui-panel ui-hit');
    root.setAttribute('role', 'dialog');
    if (dialog.speaker) {
      const name = element('div', 'ix-dialog-name ui-name');
      ui.write(name, dialog.speaker);
      root.append(name);
    }
    const line = element('p', 'ix-dialog-text');
    ui.write(line, dialog.text);
    const list = element('ol', 'ix-dialog-options');
    list.dataset.count = String(dialog.options.length);
    root.append(line, list);

    const openedAt = performance.now();
    const answer = (i: number): void => {
      if (performance.now() - openedAt < DEAF_MS) return;
      audio?.play(i < 0 ? 'ui.back' : 'ui.click', { bus: 'ui' });
      done(i);
    };
    const buttons = dialog.options.map((option, i) => {
      const button = element('button', 'ix-option');
      button.disabled = option.disabled ?? false;
      const number = element('span', 'ix-option-number ui-number');
      number.textContent = String(i + 1);
      const text = element('span', 'ix-option-text');
      ui.write(text, option.text);
      button.append(number, text);
      button.addEventListener('click', () => answer(i));
      // One highlight for mouse and keys: what the pointer touches is what Enter would choose.
      button.addEventListener('pointerenter', () => button.focus({ preventScroll: true }));
      const item = element('li', '');
      item.append(button);
      list.append(item);
      return button;
    });

    const cancellable = dialog.cancellable !== false;
    root.addEventListener('ui:cancel', () => cancellable && answer(-1));
    const keys = (e: KeyboardEvent): void => {
      if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
      const digit = /^(?:Digit|Numpad)([1-6])$/.exec(e.code);
      if (digit) buttons[Number(digit[1]) - 1]?.click();
      else if (e.code === 'KeyE') buttons.find((b) => b === document.activeElement)?.click();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', keys);

    const unlock = ctx.services.tryGet('player')?.lock('dialog');
    const unmount = ui.mount('modal', root);
    const close = ui.openMenu('dialog', { pause: false });
    buttons.find((b) => !b.disabled)?.focus({ preventScroll: true });
    audio?.play('ui.open', { bus: 'ui', volume: 0.5 });
    return () => {
      window.removeEventListener('keydown', keys);
      unmount();
      close();
      unlock?.();
    };
  };
}

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  return e;
}
