import type { GameContext, GameModule, LocalText, Unsubscribe } from '@contracts';
import type { LoadingOptions, LoadingService } from '@contracts/ext/loading.ts';
import { PACE } from '@contracts/ext/pace.ts';
import '@contracts/ext/render.ts';
import '@contracts/ext/ui.ts';
import './loading.css';
import { Progress, Settled, withoutPercent } from './progress.ts';
import { arc, FERRY, onMap } from './route.ts';
import { LoadingScreen } from './screen.ts';

const PIERS: readonly [LocalText, LocalText] = [{ tr: 'Eminönü', en: 'Eminönü' }, { tr: 'Kadıköy', en: 'Kadıköy' }];
const WAKING: LocalText = { tr: 'Sokaklar kuruluyor', en: 'Building the streets' };
/** Said once at the first start: it takes longer than all later ones. */
const MEASURING: LocalText = { tr: 'Görüntü cihazına göre ayarlanıyor, yalnızca ilk açılışta', en: 'Fitting the picture to your device, only at the first start' };
const ON_THE_WAY: LocalText = { tr: 'Yoldasın', en: 'On the way' };
/** A cover that flashes by looks like a fault. */
const LEAST_SECONDS = 0.9;
/** Share of the bar for starting the modules; the rest is the city around the player. */
const MODULES = 0.6;

class Loading implements LoadingService {
  readonly #ctx: GameContext;
  #screen: LoadingScreen | null = null;
  #progress = new Progress();
  #menu: Unsubscribe | null = null;
  #age = 0;
  #source: (() => number) | null = null;
  #settled: Settled | null = null;
  #booting = false;
  /** Shaders were missing and nothing has been said about the measuring yet. */
  #built = false;
  #waiting = 0;
  #seen = 0;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  get visible(): boolean {
    return this.#screen !== null;
  }

  /** First picture: takes over from the page itself while the modules start. */
  boot(): void {
    const { events, services } = this.#ctx;
    this.#booting = true;
    this.#progress = new Progress(7);
    this.#screen = new LoadingScreen(services.get('ui'), { way: FERRY, ends: PIERS, title: null });
    const off = events.on('kernel:progress', ({ label, ratio }) => {
      this.#screen?.say({ tr: withoutPercent(label.tr), en: withoutPercent(label.en) });
      this.#progress.report(ratio * MODULES);
      // No frames run yet; the bar has to be moved by hand.
      this.#screen?.progress(ratio * MODULES);
      this.#progress.shown = Math.max(this.#progress.shown, ratio * MODULES);
    });
    events.once('kernel:ready', () => {
      off();
      this.#screen?.say(WAKING);
      this.#settled = new Settled(12, 60);
      // The start of the modules is no waiting for the city.
      this.#seen = performance.now();
    });
  }

  async during<T>(work: Promise<T>, opts: LoadingOptions = {}): Promise<T> {
    this.#waiting++;
    if (!this.#screen) {
      const { from, to, title } = opts;
      const ui = this.#ctx.services.get('ui');
      const way = from && to ? arc(onMap(from), onMap(to)) : FERRY;
      this.#screen = new LoadingScreen(ui, { way, ends: from && to ? [null, title ?? null] : PIERS, title: title ?? ON_THE_WAY });
      this.#screen.say(from && to ? ON_THE_WAY : WAKING);
      this.#progress = new Progress(3);
      this.#menu = ui.openMenu('loading', { pause: false });
      this.#age = 0;
    }
    this.#source = opts.progress ?? null;
    try {
      return await work;
    } finally {
      const rest = LEAST_SECONDS - this.#age;
      if (rest > 0) await new Promise((done) => setTimeout(done, rest * 1000));
      if (--this.#waiting === 0 && !this.#booting) this.#close();
    }
  }

  update(dt: number): void {
    const screen = this.#screen, now = performance.now(), real = Math.min((now - this.#seen) / 1000, 5);
    this.#seen = now;
    if (!screen) return;
    this.#age += dt;
    if (this.#source) this.#progress.report(this.#source());
    screen.progress(this.#progress.step(dt, !this.#source));
    screen.update(dt);
    if (!this.#settled) return;
    const missing = this.#ctx.services.tryGet('render')?.compiling ?? 0;
    if (missing) this.#built = true;
    else if (this.#built && PACE.measuring) {
      this.#built = false;
      screen.say(MEASURING);
    }
    // The clock of the game runs slower than a slow machine; patience counts in real seconds.
    if (this.#settled.step(real, this.#cityBusy(), missing, PACE.measuring, this.#streetStands())) {
      this.#settled = null;
      this.#booting = false;
      if (!this.#waiting) this.#close();
    }
  }

  #cityBusy(): boolean {
    // Shaders are built in the background; what still lacks one is not in the picture.
    return !!this.#ctx.services.tryGet('render')?.busy || !this.#streetStands();
  }

  /** The far city may still arrive in the background; what counts is the street around the player. */
  #streetStands(): boolean {
    const { services } = this.#ctx, world = services.tryGet('world'), jobs = services.tryGet('jobs'), at = services.tryGet('player')?.position;
    if (!world) return true;
    return at ? world.isReady(at.x, at.z, 180) : !((jobs?.pending.worker ?? 0) + (jobs?.pending.main ?? 0));
  }

  #close(): void {
    this.#screen?.progress(1);
    this.#screen?.close();
    this.#screen = null;
    this.#source = null;
    this.#menu?.();
    this.#menu = null;
  }

  dispose(): void {
    this.#close();
  }
}

let loading: Loading | null = null;

export default {
  runsWhilePaused: true,
  init(ctx) {
    loading = new Loading(ctx);
    ctx.services.provide('loading', loading);
    // Pictures for tests need the city, not its cover.
    if (!ctx.params.has('shot') && !ctx.params.has('play')) loading.boot();
  },
  update: (dt) => loading?.update(dt),
  dispose() {
    loading?.dispose();
    loading = null;
  },
} satisfies GameModule;
