import type { GameContext, LocalText, UiService } from '@contracts';
import '@contracts/ext/characters.ts';
import { type Camera, Vector3 } from 'three/webgpu';
import type { Person } from '../body/person.ts';
import './npcs.css';

const MAX = 7, REACH = 26;
interface Bubble { el: HTMLDivElement; who: Person | null; until: number; text: LocalText | null; width: number }

/** Words over heads; only where there is a screen. A handful of elements that are moved, never created while playing. */
export class Bubbles {
  readonly #ui: UiService;
  readonly #camera: () => Camera;
  readonly #root: HTMLDivElement;
  readonly #off: () => void;
  readonly #all: Bubble[] = [];
  readonly #at = new Vector3();
  #now = 0;

  constructor(ctx: GameContext) {
    this.#ui = ctx.services.tryGet('ui')!;
    this.#camera = () => ctx.services.tryGet('render')!.camera;
    this.#root = document.createElement('div');
    this.#root.className = 'npc-bubbles';
    for (let i = 0; i < MAX; i++) {
      const el = document.createElement('div');
      el.className = 'npc-bubble';
      el.hidden = true;
      this.#root.append(el);
      this.#all.push({ el, who: null, until: 0, text: null, width: 0 });
    }
    this.#off = this.#ui.mount('world', this.#root);
  }

  say(who: Person, text: LocalText, seconds: number): void {
    if (who.distance > REACH + 6) return;
    // The own bubble, a free one, or that of whoever is farthest away.
    const b = this.#all.find((x) => x.who === who) ?? this.#all.find((x) => !x.who) ?? this.#all.reduce((a, c) => (c.who!.distance > a.who!.distance ? c : a));
    if (b.who && b.who !== who && b.who.distance < who.distance) return;
    b.who = who;
    b.until = this.#now + seconds;
    b.text = text;
    b.el.textContent = this.#ui.t(text);
    b.el.hidden = false;
  }

  /** After the camera has moved. */
  update(dt: number): void {
    this.#now += dt;
    const camera = this.#camera(), w = window.innerWidth, h = window.innerHeight, hidden = !this.#ui.hudVisible;
    for (const b of this.#all) {
      if (!b.who) continue;
      if (this.#now > b.until || b.who.handle.visible === false) {
        this.hush(b.who);
        continue;
      }
      const o = this.#at, p = b.who.position;
      if (b.who.handle.speechPoint) b.who.handle.speechPoint(o);
      else o.set(p.x, p.y + b.who.handle.look.height + 0.3, p.z);
      const d = o.distanceTo(camera.position);
      o.project(camera);
      const show = !hidden && o.z < 1 && Math.abs(o.x) < 1.1 && Math.abs(o.y) < 1.1 && d < REACH, left = b.until - this.#now;
      b.el.style.opacity = show ? String(Math.min(1, left * 3, (REACH - d) / 6)) : '0';
      if (show) b.el.style.transform = `translate(${((o.x + 1) / 2) * w}px, ${((1 - o.y) / 2) * h}px) translate(-50%, -100%) scale(${Math.max(0.68, Math.min(1, 5.5 / d + 0.35)).toFixed(3)})`;
    }
  }

  hush(who: Person): void {
    const b = this.#all.find((x) => x.who === who);
    if (!b) return;
    b.who = b.text = null;
    b.el.hidden = true;
  }

  dispose(): void {
    this.#off();
    this.#root.remove();
  }
}
