interface Task { run(): void; priority: number; order: number }

/** Short main-thread tasks, a few milliseconds per frame. Highest priority first, then first come, first served. */
export class MainQueue {
  #tasks: Task[] = [];
  #order = 0;
  #dirty = false;
  #timer: ReturnType<typeof setTimeout> | undefined;

  get size(): number {
    return this.#tasks.length;
  }

  add<T>(task: () => T, opts: { priority?: number; signal?: AbortSignal } = {}): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      this.#tasks.push({
        priority: opts.priority ?? 0,
        order: this.#order++,
        run: () => {
          if (opts.signal?.aborted) return reject(opts.signal.reason);
          try {
            resolve(task());
          } catch (error) {
            reject(error);
          }
        },
      });
      this.#dirty = true;
      // While the game loop is not running yet (loading) nobody calls `drain`; this timer does.
      this.#timer ??= setTimeout(this.#idle, 40);
    });
  }

  /** Runs tasks until the budget is spent; always at least one. */
  drain(budgetMs: number): void {
    clearTimeout(this.#timer);
    this.#timer = undefined;
    if (!this.#tasks.length) return;
    if (this.#dirty) {
      this.#tasks.sort((a, b) => b.priority - a.priority || a.order - b.order);
      this.#dirty = false;
    }
    const end = performance.now() + budgetMs;
    let done = 0;
    do this.#tasks[done++].run(); while (done < this.#tasks.length && performance.now() < end);
    this.#tasks.splice(0, done);
    if (this.#tasks.length) this.#timer = setTimeout(this.#idle, 40);
  }

  readonly #idle = (): void => this.drain(20);
}
