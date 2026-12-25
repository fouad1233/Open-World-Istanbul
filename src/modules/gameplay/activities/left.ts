/** Thrown into a script whose player has left; only the runner may swallow it. */
export class Left extends Error {
  override readonly name = 'Left';
}

/** One frame after the other for a script; ends all waits at once when the player leaves. */
export class Frames {
  #next: Array<{ resolve(dt: number): void; reject(e: Left): void }> = [];
  #over = false;

  get over(): boolean {
    return this.#over;
  }

  next(): Promise<number> {
    if (this.#over) return quiet(Promise.reject(new Left()));
    return quiet(new Promise((resolve, reject) => this.#next.push({ resolve, reject })));
  }

  tick(dt: number): void {
    const now = this.#next;
    this.#next = [];
    for (const n of now) n.resolve(dt);
  }

  end(): void {
    this.#over = true;
    const now = this.#next;
    this.#next = [];
    for (const n of now) n.reject(new Left());
  }
}

/** A script may leave a wait unawaited; its end is no error then. */
function quiet<T>(p: Promise<T>): Promise<T> {
  p.catch(() => {});
  return p;
}
