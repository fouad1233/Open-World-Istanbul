/**
 * Lives in the page, before the game. Here a picture takes a second, so for the game every worker would be done at once and every clock far
 * ahead: just what a player sees as popping and trembling would never show. While a film runs, this pretends to be the machine of the player:
 * `performance.now()` moves with the time of the game, answers of workers and downloads come as late as they would there.
 */
export function machine() {
  const real = performance.now.bind(performance), get = window.fetch.bind(window), Native = window.Worker, held = [], open = new Set();
  let on = false, base = 0, since = 0, step = 16, ahead = 0, lag = 1, net = 80, asked = 0;
  // Within a step real milliseconds count, so budgets of the main thread work; drawing in between does not.
  const now = () => (on ? base + Math.min(real() - since, step * 0.9) : real() + ahead);
  performance.now = now;
  window.__machine = {
    /** `lag` = how much slower its workers are than these, `net` = milliseconds of a download. */
    start(options = {}) {
      ({ lag = 1, net = 80 } = options);
      [base, since, on] = [now(), real(), true];
    },
    stop() {
      if (!on) return;
      ahead = Math.max(0, now() - real());
      on = false;
      for (const h of held.splice(0)) h.give();
    },
    /** The next picture comes `ms` later. What was asked for gets real time to be finished first, so a film is the same on every machine. */
    async tick(ms) {
      const limit = real() + 1500;
      while (open.size && real() < limit) await new Promise((r) => setTimeout(r, 1));
      [base, since, step] = [base + ms, real(), ms];
      held.sort((a, b) => a.due - b.due);
      while (held.length && held[0].due <= base) held.shift().give();
      await Promise.resolve();
    },
    get waiting() { return held.length; },
  };
  const later = (due) => new Promise((give) => held.push({ due, give }));
  window.fetch = async (...args) => {
    if (!on) return get(...args);
    const from = base, ticket = {};
    open.add(ticket);
    try {
      return await get(...args);
    } finally {
      open.delete(ticket);
      if (on) await later(from + net);
    }
  };
  window.Worker = class extends Native {
    #asked = new Map();
    postMessage(data, ...rest) {
      if (on && data?.id !== undefined) {
        const ticket = `${this.#id}/${data.id}`;
        this.#asked.set(data.id, [base, ticket]);
        open.add(ticket);
      }
      super.postMessage(data, ...rest);
    }
    #id = asked++;
    get onmessage() { return super.onmessage; }
    set onmessage(take) {
      super.onmessage = (e) => {
        const [from, ticket] = this.#asked.get(e.data?.id) ?? [];
        this.#asked.delete(e.data?.id);
        open.delete(ticket);
        if (!on || from === undefined) take.call(this, e);
        else void later(from + (e.data.ms ?? 0) * lag).then(() => take.call(this, e));
      };
    }
  };
}
