/** Which menus are open and whether the game stands still. Any menu may close first, not only the top one. */
export class MenuStack {
  readonly #open: Array<{ id: string; pause: boolean }> = [];
  readonly #changed: (now: MenuStack) => void;

  constructor(changed: (now: MenuStack) => void) {
    this.#changed = changed;
  }

  get size(): number {
    return this.#open.length;
  }

  get top(): string | null {
    return this.#open.at(-1)?.id ?? null;
  }

  /** One pausing menu is enough. */
  get pausing(): boolean {
    return this.#open.some((m) => m.pause);
  }

  /** The returned function closes this menu; calling it twice does no harm. */
  open(id: string, pause = true): () => void {
    const entry = { id, pause };
    this.#open.push(entry);
    this.#changed(this);
    return () => {
      const i = this.#open.indexOf(entry);
      if (i < 0) return;
      this.#open.splice(i, 1);
      this.#changed(this);
    };
  }
}
