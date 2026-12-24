interface Task { run(): void; priority: number; order: number }

/** Short main-thread tasks, a few milliseconds per frame. Highest priority first, then first come, first served. */
export class MainQueue {
  #tasks: Task[] = [];
  #order = 0;
  #dirty = false;
  #timer: ReturnType<typeof setTimeout> | undefined;
  /** The game loop runs and drains the queue every frame. */
  #looped = false;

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
      this.#wake();
    });
  }

  /** Runs tasks until the budget is spent; always at least one. */
  drain(budgetMs: number): void {
    this.#looped = true;
    this.#work(budgetMs);
  }

  /** While the modules start nobody calls `drain` and nobody plays: go on at once. Later only a stand-in for frames that do not come. */
  #wake(): void {
    this.#timer ??= setTimeout(() => this.#work(20), this.#looped ? 40 : 0);
  }

  #work(budgetMs: number): void {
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
    if (this.#tasks.length) this.#wake();
  }
}
