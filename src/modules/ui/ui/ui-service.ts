import type { GameContext, InputService, LocalText, UiLayer, UiService, Unsubscribe } from '@contracts';
import type { UiDock } from '@contracts/ext/ui.ts';
import { FocusNav } from './focus-nav.ts';
import { Glass } from './glass.ts';
import { MenuStack } from './menu-stack.ts';
import { formatMoney, parseText, pickText, type Language } from './text.ts';

const LAYERS: readonly UiLayer[] = ['world', 'hud', 'prompt', 'menu', 'modal', 'loading', 'debug'];
/** Docks that stand in one column on a phone; elsewhere the column box has no layout of its own. */
const COLUMNS: ReadonlyArray<readonly UiDock[]> = [['bottom-left'], ['top-left', 'top'], ['top-right', 'bottom-right'], ['bottom']];

/** Layers, corners, texts and menus over the canvas. State the CSS needs sits as `data-*` on the root element. */
export class Ui implements UiService {
  readonly root = document.createElement('div');
  readonly #ctx: GameContext;
  readonly #layers = new Map<UiLayer, HTMLElement>();
  readonly #docks = new Map<UiDock, HTMLElement>();
  readonly #glass: Glass;
  /** Frames until the pause button that nobody holds is let go. */
  #pressing = 0;
  readonly #texts = new WeakMap<Element, LocalText>();
  readonly #stack: MenuStack;
  readonly #nav: FocusNav;
  readonly #off: Unsubscribe[] = [];
  #language: Language = 'tr';
  #device: InputService['device'] = 'keyboard';
  #hudVisible = true;
  #paused = false;
  #menu: { release?: Unsubscribe; hadPointerLock: boolean } | null = null;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    this.root.id = 'ui';
    for (const id of LAYERS) {
      const layer = document.createElement('div');
      layer.className = 'ui-layer';
      layer.dataset.layer = id;
      this.#layers.set(id, layer);
      this.root.append(layer);
    }
    const docks = document.createElement('div');
    docks.className = 'ui-docks';
    for (const ids of COLUMNS) {
      const column = document.createElement('div');
      column.className = 'ui-column';
      for (const id of ids) {
        const dock = document.createElement('div');
        dock.className = 'ui-dock';
        dock.dataset.dock = id;
        this.#docks.set(id, dock);
        column.append(dock);
      }
      docks.append(column);
    }
    this.#layers.get('hud')!.append(docks);
    document.body.append(this.root);

    this.#stack = new MenuStack(() => this.#menusChanged());
    this.#nav = new FocusNav([this.#layers.get('modal')!, this.#layers.get('menu')!], () => this.#input);
    const keys = (e: KeyboardEvent): void => {
      if (this.menuOpen) this.#nav.onKeyDown(e);
    };
    window.addEventListener('keydown', keys);
    this.#off.push(() => window.removeEventListener('keydown', keys));

    this.#device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
    this.#showDevice();
    this.#applySettings();
    this.#glass = new Glass(ctx, this, () => this.#back());
    this.#off.push(() => this.#glass.dispose());
    this.#off.push(ctx.events.on('settings:changed', ({ key }) => {
      if (key === 'language' || key === 'uiScale') this.#applySettings();
    }));
  }

  get #input(): InputService | undefined {
    return this.#ctx.services.tryGet('input');
  }

  mount(layer: UiLayer, element: HTMLElement): Unsubscribe {
    this.#layers.get(layer)!.append(element);
    return () => element.remove();
  }

  dock(where: UiDock, element: HTMLElement, order = 100): Unsubscribe {
    element.style.order = String(order);
    this.#docks.get(where)!.append(element);
    return () => element.remove();
  }

  t(text: LocalText): string {
    return pickText(text, this.#language);
  }

  money(amount: number): string {
    return formatMoney(amount, this.#language);
  }

  write(element: HTMLElement, text: LocalText): void {
    this.#texts.set(element, text);
    element.dataset.text = '';
    const parts = parseText(this.t(text));
    if (parts.every((p) => typeof p === 'string')) element.textContent = parts.join('');
    else element.replaceChildren(...parts.map((p) => (typeof p === 'string' ? p : this.#keyCap(p.action))));
  }

  #keyCap(action: Parameters<InputService['label']>[0]): HTMLElement {
    const cap = document.createElement('kbd');
    cap.className = 'ui-key';
    cap.textContent = this.#input?.label(action) ?? action;
    return cap;
  }

  get hudVisible(): boolean {
    return this.#hudVisible;
  }

  set hudVisible(visible: boolean) {
    this.#hudVisible = visible;
    this.root.toggleAttribute('data-hud-hidden', !visible);
  }

  get menuOpen(): boolean {
    return this.#stack.size > 0;
  }

  openMenu(id: string, opts?: { pause?: boolean }): Unsubscribe {
    return this.#stack.open(id, opts?.pause !== false);
  }

  update(dt: number): void {
    const device = this.#input?.device ?? this.#device;
    if (device !== this.#device) {
      this.#device = device;
      this.#showDevice();
      this.#rewrite();
    }
    if (this.#pressing && --this.#pressing === 0) this.#input?.inject('touch-back', null);
    if (this.menuOpen) this.#nav.update(dt);
  }

  /** What Escape does: closes what is open, otherwise pauses. */
  #back(): void {
    if (this.menuOpen) return this.#nav.back();
    this.#input?.inject('touch-back', { actions: { pause: true } });
    this.#pressing = 2;
  }

  dispose(): void {
    this.#menu?.release?.();
    for (const off of this.#off) off();
    this.root.remove();
  }

  #menusChanged(): void {
    const { time } = this.#ctx, stack = this.#stack;
    this.root.toggleAttribute('data-menu-pause', stack.pausing);
    void this.#glass.awake(!stack.pausing);
    if (stack.size && !this.#menu) {
      this.#menu = { release: this.#input?.push('menu'), hadPointerLock: document.pointerLockElement !== null };
      this.#input?.releasePointerLock();
      this.#nav.opened();
    } else if (!stack.size && this.#menu) {
      const { release, hadPointerLock } = this.#menu;
      this.#menu = null;
      release?.();
      (document.activeElement as HTMLElement | null)?.blur();
      if (hadPointerLock) this.#input?.requestPointerLock();
    }
    // Somebody else may have paused the game; only undo our own pause.
    if (stack.pausing !== this.#paused) {
      this.#paused = stack.pausing;
      time.paused = stack.pausing;
    }
  }

  #showDevice(): void {
    this.root.dataset.device = this.#device;
  }

  #applySettings(): void {
    const { settings } = this.#ctx;
    this.#language = settings.get('language');
    // `text-transform: uppercase` needs it: i becomes İ in Turkish only.
    document.documentElement.lang = this.#language;
    this.root.style.setProperty('--ui-scale', String(settings.get('uiScale') ?? 1));
    this.#rewrite();
  }

  #rewrite(): void {
    for (const e of this.root.querySelectorAll<HTMLElement>('[data-text]')) {
      const text = this.#texts.get(e);
      if (text) this.write(e, text);
    }
  }
}
