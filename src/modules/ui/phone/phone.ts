import type { GameContext, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/audio.ts';
import type { PhoneApp, PhoneMessage, PhoneService } from '@contracts/ext/phone.ts';
import { icon, svg } from './icons.ts';
import type { Inbox } from './inbox.ts';
import { clock, el, say, text } from './kit.ts';
import { paintWallpaper } from './wallpaper.ts';

/** Pixels the grip has to be pulled down to put the phone away. */
const PULL = 70;

/** The device: home screen, one app at a time, the hand that holds it. */
export class Phone implements PhoneService {
  readonly root = el('div', 'pn-root');
  readonly #ctx: GameContext;
  readonly #ui: UiService;
  readonly #inbox: Inbox;
  readonly #apps = new Map<string, PhoneApp>();
  readonly #sizes: ResizeObserver;
  readonly #screen = el('div', 'pn-screen');
  readonly #paper = el('canvas', 'pn-paper');
  readonly #time = el('span', 'ui-number');
  readonly #page = el('div', 'pn-page');
  readonly #banner = el('div', 'pn-banner');
  #off: Unsubscribe[] = [];
  #leave: Unsubscribe | null = null;
  #current: string | null = null;
  #tick = 0;
  #bannerLeft = 0;

  constructor(ctx: GameContext, inbox: Inbox) {
    this.#ctx = ctx;
    this.#ui = ctx.services.get('ui');
    this.#inbox = inbox;
    inbox.onArrival = (m) => this.#announce(m);
    const bar = el('button', 'pn-bar', el('i')), top = el('div', 'pn-status', this.#time, el('span', 'pn-net', 'BOĞAZ 5G'), el('i', 'pn-battery'));
    bar.type = 'button';
    bar.ariaLabel = this.#ui.t(text('Ana ekran', 'Home screen'));
    bar.addEventListener('click', () => (this.#current ? this.#home() : this.close()));
    this.#pull(top, bar);
    this.#screen.append(this.#paper, top, this.#page, bar);
    this.root.append(el('div', 'pn-body ui-hit', this.#screen));
    // The size may be known only after a picture: the wallpaper is painted for the shape it has then.
    this.#sizes = new ResizeObserver(() => this.isOpen && this.#refresh());
    this.#sizes.observe(this.#screen);
    this.root.addEventListener('ui:cancel', (e) => {
      e.preventDefault();
      if (this.#current) this.#home();
      else this.close();
    });
  }

  /** Down with the thumb puts it away. */
  #pull(...grips: HTMLElement[]): void {
    for (const grip of grips) {
      let from = 0;
      grip.addEventListener('pointerdown', (e) => {
        from = e.clientY;
        grip.setPointerCapture(e.pointerId);
      });
      grip.addEventListener('pointermove', (e) => {
        if (from && grip.hasPointerCapture(e.pointerId)) this.#screen.parentElement!.style.translate = `0 ${Math.max(0, e.clientY - from)}px`;
      });
      for (const type of ['pointerup', 'pointercancel'] as const) grip.addEventListener(type, (e) => {
        this.#screen.parentElement!.style.translate = '';
        if (from && e.clientY - from > PULL) this.close();
        from = 0;
      });
    }
  }

  get isOpen(): boolean {
    return this.#off.length > 0;
  }

  get app(): string | null {
    return this.#current;
  }

  get unread(): number {
    return this.#inbox.unread;
  }

  addApp(app: PhoneApp): Unsubscribe {
    this.#apps.set(app.id, app);
    if (this.isOpen && !this.#current) this.#home();
    return () => void this.#apps.delete(app.id);
  }

  message(message: PhoneMessage): void {
    this.#inbox.add(message);
  }

  #announce(message: PhoneMessage): void {
    if (this.isOpen) return;
    // A small card in the corner; the key opens the conversation.
    const e = this.#banner;
    e.replaceChildren(el('span', 'pn-app-icon', icon('messages')), el('span', 'pn-row-words', say(this.#ui, 'b', '', message.from), say(this.#ui, 'small', '', message.text)));
    // With touch controls the thumb lies there, and the speed is shown above it.
    if (!e.isConnected) this.#ui.dock(this.#ctx.services.tryGet('input')?.device === 'touch' ? 'top' : 'bottom-right', e, 5);
    this.#bannerLeft = 7;
  }

  open(app?: string): void {
    if (!this.isOpen) {
      if (this.#ui.menuOpen) return;
      const { services } = this.#ctx, character = services.tryGet('player')?.character, mode = services.tryGet('player')?.mode;
      this.#bannerLeft = 0;
      this.#banner.remove();
      this.#off = [this.#ui.mount('menu', this.root), this.#ui.openMenu('phone', { pause: false })];
      if (character && mode === 'foot') {
        character.hold('phone');
        character.play('phone', { upperBody: true });
        this.#off.push(() => {
          character.hold(null);
          character.play('idle', { upperBody: true });
        });
      }
      services.tryGet('audio')?.play('ui.open', { bus: 'ui' });
      this.#refresh();
    }
    if (app && this.#apps.has(app)) this.#start(app);
    else this.#home();
  }

  close(): void {
    if (!this.isOpen) return;
    this.#leave?.();
    this.#leave = this.#current = null;
    for (const undo of this.#off) undo();
    this.#off = [];
    this.#ctx.services.tryGet('audio')?.play('ui.close', { bus: 'ui' });
  }

  #clear(): void {
    this.#leave?.();
    this.#leave = null;
    this.#page.replaceChildren();
  }

  #home(): void {
    this.#clear();
    this.#current = null;
    const apps = [...this.#apps.values()].sort((a, b) => a.order - b.order), grid = el('div', 'pn-grid'), dock = el('div', 'pn-dock');
    for (const a of apps) (a.order < 10 ? dock : grid).append(this.#button(a));
    const environment = this.#ctx.services.tryGet('environment'), day = environment?.date, big = el('div', 'pn-clock', el('b', 'ui-number', clock(environment?.timeOfDay ?? 12)));
    if (day) big.append(el('span', '', new Date(Date.UTC(day.year, day.month - 1, day.day)).toLocaleDateString(this.#ctx.settings.get('language') === 'tr' ? 'tr-TR' : 'en-GB', { day: 'numeric', month: 'long', weekday: 'long', timeZone: 'UTC' })));
    this.#page.className = 'pn-page home';
    this.#page.append(big, grid, dock);
    this.root.dataset.app = '';
    this.#ctx.events.emit('phone:opened', { app: null });
  }

  #button(a: PhoneApp): HTMLElement {
    const sign = el('span', 'pn-app-icon', svg(a.icon)), b = el('button', 'pn-app', sign, say(this.#ui, 'span', 'pn-app-name', a.title)), n = a.badge?.() ?? 0;
    b.type = 'button';
    b.dataset.id = a.id;
    sign.style.background = a.color;
    if (n > 0) sign.append(el('b', 'pn-badge ui-number', String(Math.min(99, n))));
    b.addEventListener('click', () => this.#start(a.id));
    return b;
  }

  #start(id: string): void {
    const app = this.#apps.get(id)!, back = el('button', 'pn-back', icon('back')), host = el('div', 'pn-host');
    this.#clear();
    this.#current = id;
    this.root.dataset.app = id;
    back.type = 'button';
    back.ariaLabel = this.#ui.t(text('Geri', 'Back'));
    back.addEventListener('click', () => {
      // An app with its own second page goes back by itself.
      if (host.dispatchEvent(new CustomEvent('phone:back', { cancelable: true }))) this.#home();
    });
    this.#page.className = 'pn-page app';
    this.root.style.setProperty('--app', app.color);
    this.#page.append(el('header', 'pn-head', back, say(this.#ui, 'h2', 'ui-name', app.title)), host);
    this.#leave = app.open(host) ?? null;
    this.#ctx.events.emit('phone:opened', { app: id });
  }

  #refresh(): void {
    const hour = this.#ctx.services.tryGet('environment')?.timeOfDay ?? 17.5;
    this.#time.textContent = clock(hour);
    const r = this.#screen.getBoundingClientRect(), w = this.#screen.clientWidth || r.width, h = this.#screen.clientHeight || r.height;
    if (w && h) paintWallpaper(this.#paper, hour, w, h);
  }

  update(dt: number): void {
    const input = this.#ctx.services.tryGet('input');
    if (input?.pressed('phone')) {
      if (this.isOpen) this.close();
      else this.open(this.#bannerLeft > 0 ? 'messages' : undefined);
    }
    if (this.#bannerLeft > 0 && (this.#bannerLeft -= dt) <= 0) this.#banner.remove();
    if (!this.isOpen || (this.#tick += dt) < 5) return;
    this.#tick = 0;
    this.#refresh();
  }

  dispose(): void {
    this.close();
    this.#sizes.disconnect();
    this.#banner.remove();
  }
}
