import type { GameContext, Unsubscribe } from '@contracts';
import type { HeatTestService } from '@contracts/ext/heat-test.ts';
import '@contracts/ext/loading.ts';
import { isHandheld, PACE } from '@contracts/ext/pace.ts';
import '@contracts/ext/render.ts';
import { resultCard } from './card.ts';
import { Panel } from './panel.ts';
import { Readings, type Glance } from './readings.ts';
import { chipName, gameVersion, measured, pictureSettings, systemName, writeReport } from './report.ts';
import { Ride } from './ride.ts';
import { tell, type Device } from './story.ts';

/** Seconds of the whole ride, and how many rows it gives: one every ten seconds. */
const LENGTH = 600, ROWS = 60;
const TITLE = { tr: 'Isı testi hazırlanıyor', en: 'Preparing the heat test' }, BACK = { tr: 'Sonuç hazırlanıyor', en: 'Preparing the result' };

/** Runs one test from the first street to the closed card. */
export class HeatTest implements HeatTestService {
  readonly #ctx: GameContext;
  #whole: Promise<void> | undefined;
  #ride: Ride | undefined;
  #readings: Readings | undefined;
  #panel: Panel | undefined;
  #planned = LENGTH;
  #stopped = false;
  #finish: (() => void) | undefined;
  readonly #off: Unsubscribe[] = [];

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  get running(): boolean {
    return !!this.#whole;
  }

  start(seconds = LENGTH): Promise<void> {
    return (this.#whole ??= this.#run(Math.max(ROWS / 10, seconds)).catch((e: unknown) => this.#ctx.log('heat-test').error('the test broke off:', e)).finally(() => {
      this.#clear();
      this.#whole = undefined;
    }));
  }

  async #run(seconds: number): Promise<void> {
    const ctx = this.#ctx, { services } = ctx, ui = services.get('ui'), ride = (this.#ride = new Ride(ctx)), covered = <T>(work: Promise<T>, title: typeof TITLE): Promise<T> => services.tryGet('loading')?.during(work, { title }) ?? work;
    this.#planned = seconds;
    this.#stopped = false;
    const over = new Promise<void>((done) => (this.#finish = done)), stop = (): void => {
      this.#stopped = true;
      this.#finish?.();
    };
    // A menu that does not pause: nobody steers, Escape comes here, the mouse is free for the button.
    const menu = ui.openMenu('heat-test', { pause: false }), panel = (this.#panel = new Panel(ui, stop));
    this.#off.push(menu, ui.mount('menu', panel.root));
    services.tryGet('input')?.releasePointerLock();
    // The phone must not fall asleep; `ui` cares for that too, but only while somebody touches something.
    const light = await navigator.wakeLock?.request('screen').catch(() => null);
    this.#off.push(() => void light?.release());
    try {
      await covered(ride.prepare(), TITLE);
      if (!(await ride.begin())) ctx.log('heat-test').warn('nobody drives: measuring at the kerb');
      this.#readings = new Readings(seconds / ROWS);
      await over;
    } finally {
      panel.root.remove();
      await covered(ride.end(), BACK);
      this.#ride = undefined;
    }
    await this.#show();
  }

  /** Every picture, also while the game waits. */
  update(dt: number): void {
    this.#ride?.update(dt);
    const readings = this.#readings;
    if (!readings || !this.#finish) return;
    const { services, time } = this.#ctx, waits = !document.hasFocus() || document.hidden || time.paused;
    if (waits || services.tryGet('loading')?.visible) readings.pause();
    else readings.frame(performance.now(), this.#glance());
    this.#panel?.show(readings.seconds, this.#planned, readings.rows.at(-1)?.fps ?? 0, waits);
    if (readings.seconds >= this.#planned) this.#finish();
  }

  #glance(): Glance {
    const r = this.#ctx.services.tryGet('render'), { battery } = PACE;
    return {
      card: r?.stats.gpuMs ?? 0, cpu: r?.stats.frameMs ?? 0, pixels: r?.sceneSize ?? [0, 0], level: r?.quality.level ?? '-', target: PACE.target, calls: r?.stats.drawCalls ?? 0,
      battery: battery && battery.level * 100, charging: battery?.charging ?? false, pressure: PACE.pressure, heat: r?.heat ?? '-',
    };
  }

  async #show(): Promise<void> {
    const { services, settings } = this.#ctx, ui = services.get('ui'), r = services.tryGet('render'), { rows, seconds } = this.#readings!, exact = r?.exactClock ?? false;
    const device: Device = !isHandheld() ? 'computer' : Math.min(screen.width, screen.height) > 700 ? 'tablet' : 'phone', ratio = devicePixelRatio;
    const report = writeReport({
      version: gameVersion(), browser: navigator.userAgent, system: await systemName(), chip: chipName(r?.gpu?.name ?? '?'),
      api: `${r?.backend === 'webgpu' ? 'WebGPU' : 'WebGL2'}, gpu time ${exact ? 'from the card' : 'by waiting'}`,
      screen: `${Math.round(screen.width * ratio)}x${Math.round(screen.height * ratio)} (x${ratio}) ${PACE.hertz} Hz, window ${innerWidth}x${innerHeight}, canvas ${r?.renderer.domElement.width}x${r?.renderer.domElement.height}`,
      settings: pictureSettings(settings.all()), measured: measured(r?.fit), length: `${Math.round(seconds)} of ${this.#planned} s${this.#stopped ? ', stopped' : ''}`,
    }, rows);
    this.#clear();
    await new Promise<void>((close) => {
      const menu = ui.openMenu('heat-result');
      this.#off.push(menu, ui.mount('menu', resultCard(ui, tell(rows, this.#planned, device, exact), rows, report, close)));
    });
  }

  #clear(): void {
    for (const off of this.#off.splice(0)) off();
    this.#panel = this.#readings = this.#finish = undefined;
  }

  dispose(): void {
    this.#finish?.();
    this.#clear();
  }
}
