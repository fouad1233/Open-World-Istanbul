import type { GameContext, UiService, Unsubscribe } from '@contracts';
import '@contracts/ext/ui.ts';

type Lockable = ScreenOrientation & { lock?(to: 'landscape'): Promise<void> };

/** iPhones have no full screen for pages; there the game goes to the home screen instead. */
const canFill = (): boolean => document.fullscreenEnabled === true && !matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;

async function fill(): Promise<void> {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    // Only a full screen may be locked; iPads and desktops refuse, which is fine.
    await (screen.orientation as Lockable).lock?.('landscape');
  } catch {
    // The browser said no: the game is played as it is.
  }
}

/**
 * The glass of a phone: full screen and sideways as soon as the player starts (any button with `data-fullscreen`), a button that
 * brings it back, a screen that waits while the phone is upright, a back gesture that does not throw anybody out, and a light that stays on.
 */
export class Glass {
  readonly #ctx: GameContext;
  readonly #ui: UiService;
  readonly #back = document.createElement('button');
  readonly #turn = document.createElement('div');
  readonly #upright = matchMedia('(orientation: portrait) and (max-width: 600px) and (pointer: coarse)');
  readonly #off: Unsubscribe[] = [];
  #wait: Unsubscribe | null = null;
  #ready = false;
  #playing = false;
  #light: WakeLockSentinel | null = null;

  /** `back` = what Escape does: closes what is open, otherwise pauses. */
  constructor(ctx: GameContext, ui: UiService & { root: HTMLElement }, back: () => void) {
    this.#ctx = ctx;
    this.#ui = ui;
    const on = (target: EventTarget, type: string, run: (e: Event) => void, capture = false): void => {
      target.addEventListener(type, run, capture);
      this.#off.push(() => target.removeEventListener(type, run, capture));
    };
    this.#back.className = 'ui-fill ui-hit';
    this.#back.type = 'button';
    this.#back.ariaLabel = ui.t({ tr: 'Tam ekrana dön', en: 'Back to full screen' });
    this.#back.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>';
    this.#build();
    this.#off.push(ui.mount('hud', this.#back), ui.mount('loading', this.#turn), ctx.events.on('settings:changed', ({ key }) => key === 'autoFullscreen' && this.#show()));
    on(this.#back, 'click', () => void fill());
    on(ui.root, 'click', (e) => {
      if (this.#wanted && (e.target as Element).closest('[data-fullscreen]')) void fill();
    }, true);
    on(document, 'fullscreenchange', () => {
      this.#show();
      // Thrown out by a gesture: the game waits, and the button that goes on fills the screen again.
      if (this.#wanted && !document.fullscreenElement && !ui.menuOpen) back();
    });
    // The back gesture of Android begins at the edge, where the left thumb lies. The first one is caught, a second one right after it leaves.
    // Browsers only count a step of the history that was made by a touch.
    let caught = true;
    on(window, 'pointerup', (e) => {
      if (!caught || (e as PointerEvent).pointerType !== 'touch') return;
      caught = false;
      history.pushState(null, '');
    }, true);
    on(window, 'popstate', () => {
      caught = true;
      back();
    });
    // The browser takes the light away when the page is hidden.
    on(document, 'visibilitychange', () => void (!document.hidden && this.awake(this.#playing)));
    on(this.#upright, 'change', () => this.#hold());
    this.#off.push(ctx.events.once('kernel:ready', () => {
      this.#ready = true;
      this.#hold();
    }));
    this.#show();
    this.#hold();
  }

  get #wanted(): boolean {
    return canFill() && matchMedia('(pointer: coarse)').matches && this.#ctx.settings.get('autoFullscreen') !== false;
  }

  #build(): void {
    const words = document.createElement('h2'), more = document.createElement('p'), go = document.createElement('button');
    this.#turn.className = 'ui-upright ui-hit';
    this.#turn.innerHTML = '<svg viewBox="0 0 120 120" aria-hidden="true"><rect x="42" y="18" width="36" height="66" rx="6"/><path d="M54 76h12"/></svg>';
    words.className = 'ui-name';
    this.#ui.write(words, { tr: 'Telefonu yan çevir', en: 'Turn your phone sideways' });
    this.#ui.write(more, { tr: 'İstanbul geniş şehir, dikine sığmıyor. Oyun seni bekliyor.', en: 'Istanbul is a wide city and does not fit upright. The game waits for you.' });
    go.className = 'ui-button';
    go.type = 'button';
    go.hidden = !canFill();
    this.#ui.write(go, { tr: 'Tam ekranda yan aç', en: 'Open sideways in full screen' });
    go.addEventListener('click', () => void fill());
    this.#turn.append(words, more, go);
  }

  #show(): void {
    this.#back.hidden = !this.#wanted || document.fullscreenElement !== null;
  }

  #hold(): void {
    const upright = this.#upright.matches;
    this.#turn.hidden = !upright;
    // While the modules still start there is nothing to stop, only something to say.
    if (upright && this.#ready) this.#wait ??= this.#ui.openMenu('upright', { pause: true });
    else if (!upright) {
      this.#wait?.();
      this.#wait = null;
    }
  }

  /** The screen stays on while somebody plays, also with a pad in the hands. While the game waits it may go dark. */
  async awake(playing: boolean): Promise<void> {
    this.#playing = playing;
    if (!playing) {
      void this.#light?.release();
      this.#light = null;
    } else if (!this.#light || this.#light.released) {
      this.#light = await navigator.wakeLock?.request('screen').catch(() => null) ?? null;
      if (!this.#playing) void this.awake(false);
    }
  }

  dispose(): void {
    void this.awake(false);
    this.#wait?.();
    for (const off of this.#off) off();
  }
}
