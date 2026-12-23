import type { GameContext, LocalText, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/ui.ts';
import type { Atlas } from '../atlas.ts';
import type { Discovery } from '../discovery.ts';
import type { Guide } from '../guide.ts';
import type { Category, Pin, Pins } from '../pins.ts';
import type { WaterName } from '../places.ts';
import { MapView } from '../projection.ts';
import type { Theme } from '../render/palette.ts';
import type { Taxi } from '../travel.ts';
import { Card } from './card.ts';
import { DistrictList } from './district-list.ts';
import { distance, el } from './dom.ts';
import { Filters } from './filters.ts';
import { Motion } from './motion.ts';
import { Painter } from './painter.ts';
import { SearchBox } from './search-box.ts';

export interface MapParts {
  ctx: GameContext;
  ui: UiService;
  atlas: Atlas;
  pins: Pins;
  guide: Guide;
  discovery: Discovery;
  taxi: Taxi;
  waters: readonly WaterName[];
  districts: ReadonlyArray<{ name: LocalText; x: number; z: number; id: string }>;
  /** Filters stay as they are until the game ends. */
  hidden: Set<Category>;
  /** View of the last visit; null = start at the player. */
  last: { x: number; z: number; scale: number } | null;
  theme(): Theme;
  where(): { x: number; z: number; heading: number } | null;
}

const SIGNS = {
  plus: 'M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z', minus: 'M4 11h16v2H4z', here: 'M12 2l8 19-8-4.500L4 21z', list: 'M4 5h3v3H4zm5 0h11v3H9zM4 10.500h3v3H4zm5 0h11v3H9zM4 16h3v3H4zm5 0h11v3H9z',
};
const TOUCH = matchMedia('(pointer: coarse)');

/** The big map. Lives in the pause menu and, opened with the map key, over the whole screen. */
export class MapPage {
  readonly root = el('div', 'map-page ui-hit');
  readonly #p: MapParts;
  readonly #view = new MapView();
  readonly #motion: Motion;
  readonly #painter = new Painter();
  readonly #canvas = el('canvas', 'map-canvas');
  readonly #cross = el('div', 'map-cross');
  readonly #here = el('div', 'map-here ui-bare');
  readonly #bar = el('div', 'map-scale ui-number');
  readonly #card: Card;
  readonly #search: SearchBox;
  readonly #filters: Filters;
  readonly #list: DistrictList;
  readonly #sizes: ResizeObserver;
  readonly #fingers = new Map<number, { x: number; y: number }>();
  #selected: Pin | null = null;
  #context: Unsubscribe | null = null;
  #dpr = 1;
  #dirty = true;
  #state = '';
  /** Pointer over the map; null = the crosshair in the middle speaks. */
  #mouse: { x: number; y: number } | null = null;
  #speed = { x: 0, y: 0, at: 0 };
  #travelled = 0;
  #pinch = 0;
  #nameWait = 0;
  #nameAt = '';
  #ready = false;
  /** Milliseconds per picture. */
  ms = 0;

  constructor(parts: MapParts, close: () => void, closable: boolean) {
    this.#p = parts;
    const { ui } = parts;
    this.#motion = new Motion(this.#view, parts.atlas.world);
    this.#canvas.tabIndex = 0;
    this.#canvas.dataset.first = '';
    this.#canvas.setAttribute('role', 'application');
    this.#card = new Card(parts, () => this.#select(null), close);
    this.#search = new SearchBox(parts, () => this.#view, (at, scale, pin) => {
      this.#motion.fly(at.x, at.z, scale);
      this.#select(pin, pin ? undefined : at);
      this.#canvas.focus({ preventScroll: true });
    });
    this.#filters = new Filters(parts, () => (this.#dirty = true));
    this.#list = new DistrictList(parts, (at, scale) => this.#motion.fly(at.x, at.z, scale));

    const tools = el('div', 'map-tools');
    const tool = (sign: keyof typeof SIGNS, title: LocalText, run: () => void): HTMLButtonElement => {
      const button = el('button', 'map-tool ui-panel');
      button.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="${SIGNS[sign]}"/></svg>`;
      button.title = ui.t(title);
      button.setAttribute('aria-label', ui.t(title));
      button.addEventListener('click', run);
      tools.append(button);
      return button;
    };
    tool('plus', { tr: 'Yaklaş', en: 'Zoom in' }, () => this.#motion.zoom(1.8));
    tool('minus', { tr: 'Uzaklaş', en: 'Zoom out' }, () => this.#motion.zoom(1 / 1.8));
    tool('here', { tr: 'Neredeyim?', en: 'Where am I?' }, () => this.#home());
    tool('list', { tr: 'Semtler', en: 'Districts' }, () => this.#list.toggle());

    const side = el('div', 'map-side', this.#search.root, this.#filters.root), keys = el('div', 'map-keys ui-bare');
    ui.write(keys, closable ? { tr: '{map} kapat · tıkla: işaretle · tekerlek: yaklaş', en: '{map} close · click: mark · wheel: zoom' } : { tr: 'Tıkla: işaretle · tekerlek: yaklaş', en: 'Click: mark · wheel: zoom' });
    this.root.append(this.#canvas, this.#cross, this.#here, side, tools, this.#list.root, this.#card.root, el('div', 'map-foot', keys, this.#bar, el('small', 'map-credit', '© OpenStreetMap')));
    if (closable) {
      const x = el('button', 'map-close ui-panel');
      x.append(el('i', 'ui-icon'));
      (x.firstElementChild as HTMLElement).dataset.icon = 'cross';
      x.setAttribute('aria-label', ui.t({ tr: 'Kapat', en: 'Close' }));
      x.addEventListener('click', close);
      this.root.append(x);
    }
    this.root.addEventListener('ui:cancel', (e) => {
      // First close what lies on the map, then the map.
      if (!this.#search.clear() && !this.#list.close() && !this.#filters.close()) {
        if (!closable) return;
        close();
      } else this.#canvas.focus({ preventScroll: true });
      e.stopPropagation();
    });
    this.#listen();
    this.#sizes = new ResizeObserver(() => this.#resize());
    this.#sizes.observe(this.root);
    void document.fonts.ready.then(() => (this.#dirty = true));
  }

  get view(): MapView {
    return this.#view;
  }

  /** For tests and other modules: look at a place. */
  show(x: number, z: number, scale: number): void {
    this.#ready = true;
    this.#motion.jump(x, z, scale);
  }

  focus(): void {
    this.#canvas.focus({ preventScroll: true });
  }

  #home(): void {
    const at = this.#p.where();
    if (at) this.#motion.fly(at.x, at.z, Math.min(2.2, this.#view.scale));
  }

  #resize(): void {
    const v = this.#view, w = this.root.clientWidth, h = this.root.clientHeight;
    if (!w || !h) return;
    this.#dpr = Math.min(2, devicePixelRatio || 1);
    v.width = w;
    v.height = h;
    this.#canvas.width = Math.round(w * this.#dpr);
    this.#canvas.height = Math.round(h * this.#dpr);
    this.#dirty = true;
    if (this.#ready) return;
    this.#ready = true;
    const last = this.#p.last, at = this.#p.where();
    this.#motion.jump(at?.x ?? last?.x ?? 0, at?.z ?? last?.z ?? 0, last?.scale ?? 3.4);
  }

  #select(pin: Pin | null, at?: { x: number; z: number }): void {
    this.#selected = pin;
    this.#dirty = true;
    if (pin) {
      this.#p.guide.set(pin.blip.position);
      this.#card.showPin(pin);
    } else if (at) {
      this.#p.guide.set(at);
      this.#card.showPoint(at);
    } else {
      this.#p.guide.set(null);
      this.#card.hide();
    }
  }

  /** Click, tap or the confirm key at a point of the screen. */
  #press(x: number, y: number): void {
    const hit = this.#hit(x, y), v = this.#view;
    if (hit && hit.pins.length > 1) {
      this.#motion.zoom(2.6, x, y);
      return;
    }
    if (hit) return this.#select(hit.pins[0] === this.#selected ? null : hit.pins[0]);
    const at = v.toWorld(x, y), flag = this.#p.guide.waypoint;
    if (flag && Math.hypot(flag.x - at.x, flag.z - at.z) < 22 * v.scale) this.#select(null);
    else this.#select(null, at);
  }

  #hit(x: number, y: number): { pins: Pin[] } | null {
    let best: { pins: Pin[] } | null = null, near = Infinity;
    for (const t of this.#painter.targets) {
      const d = Math.hypot(t.x - x, t.y - y);
      if (d < t.r + (TOUCH.matches ? 7 : 0) && d < near) [best, near] = [t, d];
    }
    return best;
  }

  #listen(): void {
    const c = this.#canvas, spot = (e: MouseEvent): { x: number; y: number } => {
      const r = c.getBoundingClientRect();
      return { x: ((e.clientX - r.left) * this.#view.width) / r.width, y: ((e.clientY - r.top) * this.#view.height) / r.height };
    };
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      // The game counts wheel steps as keys; here the wheel is ours.
      e.stopPropagation();
      const { x, y } = spot(e);
      this.#motion.zoom(2 ** (-e.deltaY * (e.deltaMode ? 0.05 : e.ctrlKey ? 0.012 : 0.0032)), x, y);
    }, { passive: false });
    c.addEventListener('pointerdown', (e) => {
      if (e.button) return;
      c.setPointerCapture(e.pointerId);
      c.focus({ preventScroll: true });
      this.#fingers.set(e.pointerId, spot(e));
      this.#motion.release(0, 0);
      this.#speed = { x: 0, y: 0, at: performance.now() };
      if (this.#fingers.size === 1) this.#travelled = 0;
      else this.#travelled = 99;
      this.#pinch = 0;
    });
    c.addEventListener('pointermove', (e) => {
      const now = spot(e), before = this.#fingers.get(e.pointerId);
      if (e.pointerType === 'mouse') this.#mouse = now;
      if (!before) return;
      this.#fingers.set(e.pointerId, now);
      const dx = now.x - before.x, dy = now.y - before.y, n = this.#fingers.size, time = performance.now(), dt = Math.max(1, time - this.#speed.at) / 1000;
      this.#travelled += Math.hypot(dx, dy);
      if (this.#travelled < 5) return;
      this.#motion.pan(dx / n, dy / n);
      this.#speed = { x: this.#speed.x * 0.6 + (dx / dt) * 0.4, y: this.#speed.y * 0.6 + (dy / dt) * 0.4, at: time };
      if (n === 2) {
        const [a, b] = [...this.#fingers.values()], wide = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.#pinch) this.#motion.zoom(wide / this.#pinch, (a.x + b.x) / 2, (a.y + b.y) / 2, true);
        this.#pinch = wide;
      }
    });
    const up = (e: PointerEvent): void => {
      const at = this.#fingers.get(e.pointerId);
      if (!at) return;
      this.#fingers.delete(e.pointerId);
      this.#pinch = 0;
      if (this.#fingers.size) return;
      if (this.#travelled < 5 && e.type === 'pointerup') this.#press(at.x, at.y);
      else if (performance.now() - this.#speed.at < 60) this.#motion.release(this.#speed.x, this.#speed.y);
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('pointerleave', () => (this.#mouse = null));
    c.addEventListener('keydown', (e) => {
      if (e.code !== 'Enter' && e.code !== 'NumpadEnter' && e.code !== 'Space') return;
      e.preventDefault();
      this.#press(this.#view.width / 2, this.#view.height / 2);
    });
    // The confirm button of a gamepad arrives as a click without a pointer.
    c.addEventListener('click', (e) => {
      if (e.detail === 0) this.#press(this.#view.width / 2, this.#view.height / 2);
    });
    // Keys and stick move the map; the D-pad leaves it for the panels.
    c.addEventListener('ui:adjust', (e) => {
      const input = this.#p.ctx.services.tryGet('input');
      if (input?.device !== 'gamepad' || Math.abs(input.axis('move-x')) + Math.abs(input.axis('move-y')) > 0.2) e.preventDefault();
    });
    c.addEventListener('focus', () => (this.#context ??= this.#p.ctx.services.tryGet('input')?.push('map') ?? null));
    c.addEventListener('blur', () => this.#leaveContext());
  }

  #leaveContext(): void {
    this.#context?.();
    this.#context = null;
  }

  update(dt: number): void {
    const { atlas, guide, pins, discovery } = this.#p, v = this.#view, input = this.#p.ctx.services.tryGet('input');
    if (!this.#ready || v.width < 2) return;
    const keys = this.#context && input && document.activeElement === this.#canvas;
    if (keys) {
      const x = input.axis('move-x'), y = input.axis('move-y');
      if (x || y) {
        this.#motion.pan(-x * dt * 780, y * dt * 780);
        this.#mouse = null;
      }
      if (input.down('zoom-in')) this.#motion.zoom(1 + dt * 2.4);
      if (input.down('zoom-out')) this.#motion.zoom(1 / (1 + dt * 2.4));
    }
    this.root.toggleAttribute('data-aim', !this.#mouse && !TOUCH.matches);
    this.#motion.update(dt);
    const theme = this.#p.theme(), state = `${atlas.version}|${guide.version}|${guide.left?.metres ?? 0}|${pins.version}|${discovery.version}|${theme}|${this.#p.ctx.settings.get('language')}`;
    if (this.#motion.moved || this.#dirty || state !== this.#state) {
      if (state !== this.#state) {
        this.#card.refresh();
        this.#filters.refresh();
      }
      this.#state = state;
      this.root.dataset.theme = theme;
      const started = performance.now();
      this.#painter.draw(this.#canvas.getContext('2d')!, v, this.#dpr, { ...this.#p, theme, player: this.#p.where(), selected: this.#selected, t: (text) => this.#p.ui.t(text) });
      this.ms += (performance.now() - started - this.ms) * 0.1;
      this.#ruler();
      this.#motion.moved = this.#dirty = false;
    }
    this.#nameWait -= dt;
    if (this.#nameWait <= 0) {
      this.#nameWait = 0.12;
      void this.#nameSpot();
    }
  }

  /** Name of what is under the pointer or the crosshair. */
  async #nameSpot(): Promise<void> {
    const v = this.#view, s = this.#mouse ?? { x: v.width / 2, y: v.height / 2 }, at = v.toWorld(s.x, s.y), key = `${Math.round(at.x / v.scale / 3)}/${Math.round(at.z / v.scale / 3)}/${v.scale.toFixed(2)}`;
    if (key === this.#nameAt) return;
    this.#nameAt = key;
    const { ui, discovery, atlas } = this.#p, hit = this.#hit(s.x, s.y), place = discovery.neighbourhoods[discovery.at(at.x, at.z)];
    this.#canvas.style.cursor = hit && this.#mouse ? 'pointer' : '';
    let first = hit?.pins.length === 1 && hit.pins[0].blip.label ? ui.t(hit.pins[0].blip.label) : null;
    if (!first && v.scale < 5) first = await atlas.ask('street', { ...at, reach: Math.max(12, 9 * v.scale) });
    if (key !== this.#nameAt) return;
    const second = place ? (place.name === place.municipality ? place.name : `${place.name}, ${place.municipality}`) : '';
    this.#here.replaceChildren(...[first && el('strong', 'ui-name', first), second && el('span', '', second)].filter((n) => n !== null && n !== ''));
  }

  #ruler(): void {
    const v = this.#view, round = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000, 10000].find((m) => m / v.scale > 54) ?? 10000;
    this.#bar.style.width = `${round / v.scale}px`;
    this.#bar.textContent = distance(round, this.#p.ctx.settings.get('language'));
  }

  dispose(): void {
    this.#p.last = { x: this.#view.x, z: this.#view.z, scale: Math.min(12, this.#view.scale) };
    this.#leaveContext();
    this.#sizes.disconnect();
    this.root.remove();
  }
}
