import type { EventBus, GameEventMap, Logger, Unsubscribe } from '@contracts';

type Handler = (payload: never) => void;

/** Typed synchronous events. A failing listener is reported and never stops the others. */
export class GameEventBus implements EventBus {
  readonly #handlers = new Map<string, Set<Handler>>();
  readonly #log: Logger;
  /** Last emissions, newest last; shown in the debug panel. */
  readonly recent: Array<{ event: string; frame: number }> = [];
  frame = 0;

  constructor(log: Logger) {
    this.#log = log;
  }

  on<K extends keyof GameEventMap>(event: K, handler: (payload: GameEventMap[K]) => void): Unsubscribe {
    let set = this.#handlers.get(event);
    if (!set) this.#handlers.set(event, (set = new Set()));
    set.add(handler as Handler);
    return () => void set.delete(handler as Handler);
  }

  once<K extends keyof GameEventMap>(event: K, handler: (payload: GameEventMap[K]) => void): Unsubscribe {
    const off = this.on(event, (payload) => {
      off();
      handler(payload);
    });
    return off;
  }

  emit<K extends keyof GameEventMap>(event: K, payload: GameEventMap[K]): void {
    this.recent.push({ event, frame: this.frame });
    if (this.recent.length > 100) this.recent.shift();
    const set = this.#handlers.get(event);
    if (!set) return;
    for (const handler of [...set]) {
      try {
        (handler as (p: GameEventMap[K]) => void)(payload);
      } catch (error) {
        this.#log.error(`listener of "${event}" failed:`, error);
      }
    }
  }

  listenerCount(event: keyof GameEventMap): number {
    return this.#handlers.get(event)?.size ?? 0;
  }
}
