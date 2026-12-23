import type { LocalText, UiService } from '@contracts';
import '@contracts/ext/ui.ts';

/** A question at the lower middle of the screen; the world goes on behind it. */
export function askQuestion(ui: UiService, question: LocalText, options: readonly LocalText[]): Promise<number> {
  return new Promise((resolve) => {
    const root = document.createElement('div');
    root.className = 'ui-question ui-panel ui-hit';
    root.setAttribute('role', 'dialog');
    const line = document.createElement('p');
    ui.write(line, question);
    const list = document.createElement('div');
    list.className = 'ui-question-options';
    const unmount = ui.mount('modal', root);
    const close = ui.openMenu('question', { pause: false });
    options.forEach((option, i) => {
      const button = document.createElement('button');
      button.className = 'ui-button';
      ui.write(button, option);
      button.addEventListener('click', () => {
        unmount();
        close();
        resolve(i);
      });
      list.append(button);
    });
    root.append(line, list);
    list.querySelector('button')?.focus({ preventScroll: true });
  });
}
