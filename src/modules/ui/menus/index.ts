import type { CameraMode, GameContext, GameModule, LocalText, Unsubscribe } from '@contracts';
import '@contracts/ext/heat-test.ts';
import type { MenuPage, MenuService } from '@contracts/ext/menus.ts';
import './menus.css';
import { byTouch, el } from './dom.ts';
import { cheatsPage, SeenCheats } from './pages/cheats.ts';
import { controlsPage } from './pages/controls.ts';
import { creditsPage } from './pages/credits.ts';
import { settingsPage } from './pages/settings.ts';
import { statusPage } from './pages/status.ts';
import { pauseEntries, pauseHead } from './pause-menu.ts';
import { MenuScreen, type MenuEntry } from './screen.ts';
import { startEntries, startHead } from './start-menu.ts';

/** Icons of pages other modules may add; anything else gets the arrow. */
const PAGE_ICONS: Record<string, string> = { map: 'map', status: 'info', settings: 'settings', controls: 'controls', cheats: 'cheat', credits: 'credits', statistics: 'trophy', saves: 'save' };
const MAP_CREDIT: LocalText = { tr: 'Harita: © OpenStreetMap katkıda bulunanlar', en: 'Map: © OpenStreetMap contributors' };

class Menus implements MenuService {
  readonly #ctx: GameContext;
  readonly #extra = new Set<MenuPage>();
  readonly #seen = new SeenCheats();
  readonly #off: Unsubscribe[] = [];
  #screen: MenuScreen | null = null;
  #handle: Unsubscribe | null = null;
  #wasOpen = false;
  #startPending = false;
  /** What the camera did before the start screen turned it round the city. */
  #cameraBefore: CameraMode | undefined;
  current: 'start' | 'pause' | null = null;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    this.#off.push(ctx.events.on('cheat:used', ({ code }) => this.#seen.add(code)));
    const hidden = (): void => {
      if (document.hidden && !this.#ui.menuOpen && !this.#startPending && !ctx.services.tryGet('loading')?.visible && !ctx.params.has('shot')) this.open();
    };
    document.addEventListener('visibilitychange', hidden);
    this.#off.push(() => document.removeEventListener('visibilitychange', hidden));
  }

  get #ui() {
    return this.#ctx.services.get('ui');
  }

  #sound(id: string, volume = 1): void {
    this.#ctx.services.tryGet('audio')?.play(id, { bus: 'ui', volume });
  }

  addPage(page: MenuPage): Unsubscribe {
    this.#extra.add(page);
    return () => this.#extra.delete(page);
  }

  #pages(kind: 'start' | 'pause'): MenuEntry[] {
    const ctx = this.#ctx;
    const own: ReadonlyArray<readonly [number, MenuPage]> = [
      [50, statusPage(ctx)], [200, settingsPage(ctx, () => this.#heatTest())], [300, controlsPage(ctx)], [400, cheatsPage(ctx, this.#seen, kind === 'pause', () => this.close())], [500, creditsPage(ctx)],
    ];
    const added = [...this.#extra].map((p) => [p.order ?? 100, p] as const);
    // Fingers have no letters to type: they get the book of codes of the `cheats` module instead.
    const typed = !byTouch();
    return [...own, ...added]
      .filter(([, p]) => p.id !== 'cheats' || typed)
      .filter(([, p]) => (p.where ?? 'pause') === 'both' || (p.where ?? 'pause') === kind)
      .map(([order, page]) => ({ id: page.id, title: page.title, icon: PAGE_ICONS[page.id] ?? 'next', order: page.id === 'map' ? 40 : order, page }));
  }

  #show(kind: 'start' | 'pause', entries: MenuEntry[], head: HTMLElement, leave: () => void): MenuScreen {
    const screen = new MenuScreen(this.#ctx, kind, [...entries, ...this.#pages(kind)], leave, head, this.#foot());
    this.#ui.mount('menu', screen.root);
    screen.root.addEventListener('click', (e) => (e.target as Element).closest('button') && this.#sound('ui.click'));
    // Focus moves with keys, pad and mouse alike.
    screen.root.addEventListener('focusin', () => this.#sound('ui.hover', 0.5));
    screen.root.addEventListener('ui:cancel', () => this.#sound('ui.back'));
    this.#screen = screen;
    this.current = kind;
    this.#handle = this.#ui.openMenu(kind, { pause: kind === 'pause' });
    screen.focusFirst();
    return screen;
  }

  /** Both languages by name, so nobody has to understand the other one to switch. */
  #foot(): HTMLElement {
    const { settings } = this.#ctx;
    const credit = el('small', 'menu-credit');
    this.#ui.write(credit, MAP_CREDIT);
    const buttons = ([['tr', 'Türkçe'], ['en', 'English']] as const).map(([id, name]) => {
      const button = el('button', 'menu-language', name);
      button.lang = id;
      button.addEventListener('click', () => {
        settings.set('language', id);
        mark();
      });
      return [id, button] as const;
    });
    const mark = (): void => buttons.forEach(([id, b]) => b.setAttribute('aria-current', String(settings.get('language') === id)));
    mark();
    return el('footer', 'menu-rail-foot', el('div', 'menu-languages', ...buttons.map(([, b]) => b)), credit);
  }

  /** The start screen appears when the loading cover begins to fade; until then the display stays hidden. */
  startSoon(): void {
    this.#startPending = true;
    this.#ui.hudVisible = false;
  }

  async #openStart(): Promise<void> {
    const { services, events } = this.#ctx;
    const camera = services.tryGet('camera');
    this.#cameraBefore = camera?.mode;
    const leave = (fresh: boolean): void => {
      this.#unveil();
      events.emit('game:started', { fresh });
    };
    const entries = await startEntries(this.#ctx, leave);
    if (this.current) return;
    if (camera) camera.mode = 'orbit';
    this.#show('start', entries, startHead(this.#ctx), () => {});
  }

  /** From the start screen into the city. */
  #unveil(): void {
    this.close();
    const camera = this.#ctx.services.tryGet('camera');
    if (camera && this.#cameraBefore) camera.mode = this.#cameraBefore;
    this.#ui.hudVisible = true;
  }

  /** The test needs the city without a menu. Whoever came from the start screen finds it again afterwards: no game has begun. */
  #heatTest(): void {
    const fromStart = this.current === 'start';
    if (fromStart) this.#unveil();
    else this.close();
    void this.#ctx.services.tryGet('heatTest')?.start().finally(() => fromStart && this.startSoon());
  }

  open(page?: string): void {
    if (!this.current) {
      const close = (): void => this.close();
      const screen = this.#show('pause', pauseEntries(this.#ctx, close), pauseHead(this.#ctx), close);
      screen.show([...this.#extra].some((p) => p.id === 'map') ? 'map' : 'status', false);
    }
    if (page) this.#screen?.show(page, true);
  }

  close(): void {
    const handle = this.#handle;
    this.#handle = null;
    this.#screen?.dispose();
    this.#screen = null;
    this.current = null;
    handle?.();
  }

  update(): void {
    if (this.#startPending) {
      if (this.#ctx.services.tryGet('loading')?.visible) return;
      this.#startPending = false;
      void this.#openStart();
    }
    const open = this.#ui.menuOpen;
    // The key that closed a menu a moment ago must not open this one.
    if (!open && !this.#wasOpen && this.#ctx.services.tryGet('input')?.pressed('pause')) this.open();
    this.#wasOpen = open;
  }

  dispose(): void {
    this.close();
    for (const off of this.#off) off();
  }
}

let menus: Menus | null = null;

export default {
  runsWhilePaused: true,
  init(ctx) {
    menus = new Menus(ctx);
    ctx.services.provide('menus', menus);
    // Pictures and tests start in the city: `?shot`, `?play`. `?menu=settings` opens a page at once.
    const wanted = ctx.params.get('menu');
    ctx.events.once('kernel:ready', () => {
      if (wanted && wanted !== 'start') menus?.open(wanted === 'pause' ? undefined : wanted);
      else if (wanted || (!ctx.params.has('shot') && !ctx.params.has('play'))) menus?.startSoon();
    });
  },
  update: () => menus?.update(),
  dispose() {
    menus?.dispose();
    menus = null;
  },
} satisfies GameModule;
