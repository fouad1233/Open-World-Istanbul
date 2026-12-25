import type { LocalText, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/ui.ts';
import '../missions.css';

interface Row {
  root: HTMLElement;
  out: HTMLElement;
  value(): string;
  alarm?(): boolean;
  shown: string;
}

/** Clock, place, load: small panel at the upper edge, and the big numbers of the countdown. */
export class Board {
  readonly #ui: UiService;
  readonly #root = document.createElement('div');
  readonly #rows = new Set<Row>();
  readonly #off: Unsubscribe;
  #next = 0;

  constructor(ui: UiService) {
    this.#ui = ui;
    this.#root.className = 'mission-board';
    this.#off = ui.dock('top', this.#root, 60);
  }

  row(label: LocalText, value: () => string, opts: { big?: boolean; alarm?: () => boolean } = {}): Unsubscribe {
    const root = document.createElement('div'), name = document.createElement('span'), out = document.createElement('b');
    root.className = `mission-row${opts.big ? ' big' : ''}`;
    this.#ui.write(name, label);
    root.append(name, out);
    const row: Row = { root, out, value, alarm: opts.alarm, shown: '' };
    // The clock stands on top.
    if (opts.big) this.#root.prepend(root);
    else this.#root.append(root);
    this.#rows.add(row);
    return () => {
      this.#rows.delete(row);
      root.remove();
    };
  }

  shout(text: LocalText, seconds: number): void {
    const e = document.createElement('div');
    e.className = 'mission-shout';
    e.textContent = this.#ui.t(text);
    const off = this.#ui.mount('hud', e);
    const play = e.animate([{ opacity: 0, transform: 'scale(1.7)' }, { opacity: 1, transform: 'scale(1)', offset: 0.18 }, { opacity: 1, offset: 0.7 }, { opacity: 0, transform: 'scale(.9)' }], { duration: seconds * 1000, fill: 'both' });
    play.finished.then(off, off);
  }

  /** Ten times a second is all a reader can follow. */
  update(dt: number): void {
    if ((this.#next -= dt) > 0) return;
    this.#next = 0.1;
    for (const r of this.#rows) {
      const text = r.value();
      if (text !== r.shown) r.out.textContent = r.shown = text;
      if (r.alarm) r.root.classList.toggle('alarm', r.alarm());
    }
  }

  dispose(): void {
    this.#off();
  }
}
