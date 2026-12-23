import type { DialogOptions, DialogService } from '@contracts/ext/dialog.ts';

/** Shows one dialog and reports the answer through `done`; the returned function takes it off the screen. */
export type ShowDialog = (dialog: DialogOptions, done: (answer: number) => void) => () => void;

/** One dialog at a time; the others wait in line. */
export class DialogQueue implements DialogService {
  readonly #show: ShowDialog;
  readonly #waiting: Array<{ dialog: DialogOptions; resolve: (answer: number) => void }> = [];
  #close: ((answer: number) => void) | null = null;
  /** Between two dialogs: whoever asks now goes on with the talk that has just been answered. */
  #breath = false;

  constructor(show: ShowDialog) {
    this.#show = show;
  }

  get open(): boolean {
    return this.#close !== null;
  }

  ask(dialog: DialogOptions): Promise<number> {
    if (!dialog.options.length || dialog.options.length > 6) throw new Error(`A dialog needs 1 to 6 options, got ${dialog.options.length}: ${dialog.text.en}`);
    return new Promise((resolve) => {
      if (this.#breath) this.#waiting.unshift({ dialog, resolve });
      else this.#waiting.push({ dialog, resolve });
      this.#next();
    });
  }

  /** Answers everything with -1: the player died or the module goes. */
  closeAll(): void {
    const rest = this.#waiting.splice(0);
    this.#close?.(-1);
    for (const { resolve } of rest) resolve(-1);
  }

  #next(): void {
    if (this.#close) return;
    const entry = this.#waiting.shift();
    if (!entry) return;
    let hide: (() => void) | null = null;
    let answered = false;
    const finish = (answer: number): void => {
      if (answered) return;
      answered = true;
      this.#close = null;
      hide?.();
      entry.resolve(answer);
      this.#breath = true;
      setTimeout(() => {
        this.#breath = false;
        this.#next();
      });
    };
    this.#close = finish;
    hide = this.#show(entry.dialog, finish);
    if (answered) hide();
  }
}
