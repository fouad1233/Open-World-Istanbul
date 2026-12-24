import type { MissionWait } from '@contracts/ext/missions.ts';

/** Thrown into a script that is over; nobody but the runner may swallow it. */
export class Ended extends Error {
  override readonly name = 'Ended';
}

interface Open {
  wait: MissionWait;
  /** `undefined` = not yet. */
  check(dt: number): unknown;
  resolve(value: unknown): void;
  reject(error: Ended): void;
}

/** What the script is waiting for. Asked once per frame on game time, so a pause stops everything. */
export class Waits {
  readonly #open = new Set<Open>();
  #over = false;

  get list(): MissionWait[] {
    return [...this.#open].map((o) => o.wait);
  }

  ask<T>(wait: MissionWait, check: (dt: number) => T | undefined): Promise<T> {
    if (this.#over) return quiet(Promise.reject(new Ended()));
    return quiet(new Promise<T>((resolve, reject) => {
      this.#open.add({ wait, check, resolve: resolve as (v: unknown) => void, reject });
    }));
  }

  tick(dt: number): void {
    for (const o of [...this.#open]) {
      if (!this.#open.has(o)) continue;
      const value = o.check(dt);
      if (value === undefined) continue;
      this.#open.delete(o);
      o.resolve(value);
    }
  }

  end(): void {
    this.#over = true;
    const open = [...this.#open];
    this.#open.clear();
    for (const o of open) o.reject(new Ended());
  }
}

/** A script may leave a help text unawaited; its end is no error then. */
export function quiet<T>(p: Promise<T>): Promise<T> {
  p.catch(() => {});
  return p;
}
