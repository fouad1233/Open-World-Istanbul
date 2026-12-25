/** What a person at home and in the street does with the keyboard, on top of the session of the play test. */
import { Session } from '../play/session.mjs';

/** Lives in the page: what the player reads, and time that passes for the timers of the browser too. */
function helpers() {
  const said = (window.__said = []);
  // Half-written files of other people cover the page of the development server.
  addEventListener('DOMContentLoaded', () => new MutationObserver(() => document.querySelector('vite-error-overlay')?.remove()).observe(document.documentElement, { childList: true, subtree: true }));
  window.__life = {
    /** Everything the game tells the player from now on. */
    listen() {
      if (window.__heard) return;
      const { events } = window.owi, note = (kind, text, who) => text && said.push(`${kind}${who ? ` ${who}` : ''}: ${text.tr ?? text}`);
      window.__heard = [
        events.on('ui:toast', ({ text }) => note('toast', text)), events.on('ui:help', ({ text }) => note('help', text)),
        events.on('ui:subtitle', ({ text, speaker }) => note('says', text, speaker?.tr ?? speaker)),
      ];
    },
    /** The key prompt at the bottom of the screen. */
    offer() {
      const now = window.owi.services.get('interaction').current, read = (t) => (typeof t === 'function' ? t() : t);
      return now && { id: now.id, text: read(now.prompt).tr, detail: read(now.detail)?.tr || '' };
    },
    /** Game time together with real time: pauses and fades of the rooms are timers of the browser. */
    async live(seconds, done, arg) {
      const end = performance.now() + 100000;
      for (let t = 0; t < seconds; t += 1 / 30) {
        const began = performance.now();
        window.owi.step(1 / 30);
        const r = done?.(arg, t);
        if (r) return r;
        await new Promise((next) => setTimeout(next, Math.max(1, 33 - (performance.now() - began))));
        if (performance.now() > end) throw new Error(`${t.toFixed(1)} s of life took 100 s`);
      }
      return null;
    },
    get room() { return window.owi.services.get('interiors').room; },
    /** Puts the player `away` metres in front of a device, `side` metres beside it, eyes on it. */
    async face(fixture, away, side = 0) {
      const { room } = window.__life, qa = window.__qa, a = room.model.anchor(`fixture.${fixture}`);
      if (!a) throw new Error(`no ${fixture} in ${room.id}`);
      const s = Math.sin(a.yaw), c = Math.cos(a.yaw), p = [a.position[0] - s * away + c * side, 0.05, a.position[2] - c * away - s * side];
      await window.__life.stand(room.toWorld(p), room.toWorld(a.position));
      qa.player.character.hold?.(null, 'right');
    },
    async stand(at, target) {
      const qa = window.__qa, yaw = Math.atan2(at[0] - target[0], at[2] - target[2]);
      await qa.wait(qa.player.teleport(at, yaw));
      qa.service('camera').lookTo(yaw, -0.25);
      await window.__life.live(0.6);
    },
    /** The city around a point: [x, y, z, yaw] of the free spots of a kind, nearest first. */
    spots(kind, radius, tag) {
      const s = window.owi.services.get('spots'), p = window.__qa.player.position, out = { x: 0, y: 0, z: 0, yaw: 0 };
      return [...s.near(p.x, p.z, radius, kind)].filter((x) => s.isFree(x) && !x.on && (!tag || x.tags?.some((t) => new RegExp(tag).test(t))))
        .map((x) => (s.place(x, out), { at: [out.x, out.y, out.z], yaw: out.yaw, tags: x.tags ?? [], d: Math.hypot(out.x - p.x, out.z - p.z) })).sort((a, b) => a.d - b.d);
    },
    dialog: () => document.querySelector('.ix-dialog') && { text: document.querySelector('.ix-dialog-text').textContent, options: [...document.querySelectorAll('.ix-option')].map((b) => `${b.textContent}${b.disabled ? ' (grey)' : ''}`) },
    purse: () => ({ money: window.owi.services.get('economy').money, hunger: window.__qa.player.hunger, bag: Object.fromEntries(window.owi.services.get('inventory').list().map(({ item, count }) => [item.id, count])) }),
  };
}

export class Life extends Session {
  prepare() {
    return Promise.all([super.prepare(), this.tab.addInitScript(helpers)]);
  }

  /** Seconds of game and browser together; ends early with the first true `done(arg)`. */
  live(seconds, done, arg) {
    return this.eval(([s, code, a]) => window.__life.live(s, code ? (0, eval)(`(${code})`) : null, a), [seconds, done?.toString() ?? null, arg ?? null]);
  }

  async said() {
    return this.eval(() => window.__said.splice(0));
  }

  offer() {
    return this.eval(() => window.__life.offer());
  }

  purse() {
    return this.eval(() => window.__life.purse());
  }

  dialog() {
    return this.eval(() => window.__life.dialog());
  }

  face(fixture, away = 0.85, side = 0) {
    return this.eval(([f, a, s]) => window.__life.face(f, a, s), [fixture, away, side]);
  }

  /** Presses the interact key when the prompt says what a player expects; `want` = part of the id or of the Turkish text. */
  async use(want) {
    const now = await this.offer();
    if (!now || (want && !new RegExp(want).test(`${now.id} ${now.text}`))) throw new Error(`the prompt says "${now?.text ?? 'nothing'}" (${now?.id ?? '-'}), expected ${want}`);
    await this.tap('interact');
    await this.live(0.3);
    return now;
  }

  /** Answers the open question with its number key; `want` = text of the answer. */
  async answer(want) {
    const asked = await this.live(3, () => window.__life.dialog());
    if (!asked) throw new Error(`no question on the screen, "${want}" cannot be answered`);
    const i = asked.options.findIndex((o) => new RegExp(want).test(o));
    if (i < 0) throw new Error(`"${asked.text}" has no answer ${want}: ${asked.options.join(' | ')}`);
    await this.live(0.3);
    await this.tab.keyboard.press(`Digit${i + 1}`, { delay: 30 });
    await this.live(0.3);
    return asked;
  }

  async press(code) {
    await this.tab.keyboard.press(code, { delay: 40 });
    await this.live(0.25);
  }

  /** Into a room as the game does it; the walk to the door is a step of its own. */
  async home(id = 'home-cihangir') {
    const now = await this.eval(() => {
      const { current, room } = window.owi.services.get('interiors');
      // Nothing of the step before stays in the hands.
      if (room) (room.kitchen.panel.close(), room.kitchen.carried = null);
      return current;
    });
    if (now === id) return;
    await this.eval(async (room) => {
      await window.__qa.wait(window.owi.services.get('interiors').enter(room));
      await window.__life.live(1);
    }, id);
  }

  async outside() {
    await this.eval(async () => {
      if (window.owi.services.get('interiors').current) await window.__qa.wait(window.owi.services.get('interiors').leave());
      await window.__life.live(0.8);
    });
  }
}
