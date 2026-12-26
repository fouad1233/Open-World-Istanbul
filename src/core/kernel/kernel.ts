import type { GameClock, GameContext, GameModule, Logger, ModuleManifest, Rng } from '@contracts';
import { SeededRng } from '../math/rng.ts';
import { DebugItems } from './debug-registry.ts';
import { GameEventBus } from './event-bus.ts';
import { LogHub, type LogLevel } from './logger.ts';
import { planModules, type PlanOptions } from './module-graph.ts';
import { Services } from './service-registry.ts';
import { Settings } from './settings.ts';

export interface ModuleSource {
  manifest: ModuleManifest;
  load(): Promise<{ default: GameModule }>;
}

export interface KernelOptions extends PlanOptions {
  params?: URLSearchParams;
  logLevel?: LogLevel;
  seed?: string;
  /** Upper limit of simulated time per frame; slower machines get slow motion instead of a spiral. */
  maxFrameDt?: number;
  /** The next picture comes at the earliest this many milliseconds after the last one. Asked before every picture. */
  minFrameMs?: () => number;
}

export interface ModuleReport {
  id: string;
  state: 'running' | 'failed' | 'skipped' | 'stopped';
  reason?: string;
  loadMs: number;
  initMs: number;
  startMs: number;
  /** Smoothed milliseconds per frame over all hooks. */
  frameMs: number;
  errors: number;
}

type Phase = 'fixedUpdate' | 'physicsStep' | 'postFixedUpdate' | 'update' | 'lateUpdate' | 'render';

interface Running {
  manifest: ModuleManifest;
  module: GameModule;
  report: ModuleReport;
  /** Errors in the current window; too many switch the module off. */
  strikes: number;
  spent: number;
}

const FIXED_DT = 1 / 60;
const MAX_FIXED_STEPS = 5;
const STRIKE_LIMIT = 10;
const STRIKE_WINDOW_FRAMES = 240;

class Clock implements GameClock {
  elapsed = 0;
  frame = 0;
  dt = 0;
  alpha = 0;
  readonly fixedDt = FIXED_DT;
  scale = 1;
  #paused = false;
  readonly #changed: (paused: boolean) => void;

  constructor(changed: (paused: boolean) => void) {
    this.#changed = changed;
  }

  get paused(): boolean {
    return this.#paused;
  }

  set paused(value: boolean) {
    if (value === this.#paused) return;
    this.#paused = value;
    this.#changed(value);
  }
}

/**
 * Starts modules in dependency order and drives their hooks. One broken module is reported and
 * switched off; the rest of the game goes on.
 */
export class Kernel {
  readonly context: GameContext;
  readonly events: GameEventBus;
  readonly services = new Services();
  readonly settings: Settings;
  readonly debug = new DebugItems();
  readonly time = new Clock((paused) => this.events.emit('game:paused', { paused }));
  readonly logs: LogHub;
  readonly reports = new Map<string, ModuleReport>();

  readonly #sources: readonly ModuleSource[];
  readonly #opts: KernelOptions;
  readonly #log: Logger;
  #running: Running[] = [];
  #accumulator = 0;
  readonly #held = new Set<Phase>();
  #raf = 0;
  #last = 0;

  constructor(sources: readonly ModuleSource[], opts: KernelOptions = {}) {
    this.#sources = sources;
    this.#opts = opts;
    this.logs = new LogHub(opts.logLevel);
    this.#log = this.logs.scope('kernel');
    this.events = new GameEventBus(this.logs.scope('events'));
    this.settings = new Settings((p) => this.events.emit('settings:changed', p));
    const seed = opts.seed ?? 'istanbul';
    this.context = {
      events: this.events,
      services: this.services,
      time: this.time,
      settings: this.settings,
      debug: this.debug,
      params: opts.params ?? new URLSearchParams(),
      log: (scope) => this.logs.scope(scope),
      rng: (s): Rng => new SeededRng(`${seed}/${s}`),
    };
  }

  get moduleIds(): string[] {
    return this.#running.map((r) => r.manifest.id);
  }

  async boot(): Promise<void> {
    const { order, skipped } = planModules(this.#sources.map((s) => s.manifest), this.#opts);
    for (const s of skipped) {
      this.reports.set(s.id, blankReport(s.id, 'skipped', s.reason));
      if (s.reason !== 'disabled') this.#log.warn(`module "${s.id}" skipped: ${s.reason}`);
    }

    // Code of all modules downloads in parallel.
    const byId = new Map(this.#sources.map((s) => [s.manifest.id, s]));
    const loading = new Map(order.map((m) => {
      const t = performance.now();
      const p = byId.get(m.id)!.load().then((mod) => ({ mod, ms: performance.now() - t }), (error: unknown) => ({ error, ms: 0 }));
      return [m.id, p] as const;
    }));

    let done = 0;
    const progress = (m: ModuleManifest): void => this.events.emit('kernel:progress', { label: m.title, ratio: done++ / (order.length * 2) });
    await this.#eachReady(order, async (manifest) => {
      progress(manifest);
      const report = blankReport(manifest.id, 'running');
      this.reports.set(manifest.id, report);
      const missing = (manifest.requires ?? []).filter((s) => !this.services.has(s as never));
      if (missing.length) return this.#fail(report, 'requires', new Error(`service not available: ${missing.join(', ')}`));
      const loaded = await loading.get(manifest.id)!;
      if ('error' in loaded) return this.#fail(report, 'load', loaded.error);
      report.loadMs = loaded.ms;
      const module = loaded.mod.default;
      const t = performance.now();
      try {
        await module.init?.(this.context);
        report.initMs = performance.now() - t;
        this.#running.push({ manifest, module, report, strikes: 0, spent: 0 });
      } catch (error) {
        this.#fail(report, 'init', error);
      }
    });
    // The hooks of a frame run in the planned order, whoever was ready first.
    this.#running.sort((a, b) => order.indexOf(a.manifest) - order.indexOf(b.manifest));

    const running = new Map(this.#running.map((r) => [r.manifest, r]));
    await this.#eachReady([...running.keys()], async (manifest) => {
      progress(manifest);
      const r = running.get(manifest)!, t = performance.now();
      try {
        await r.module.start?.(this.context);
        r.report.startMs = performance.now() - t;
      } catch (error) {
        this.#stop(r, 'start', error);
      }
    });
    this.events.emit('kernel:progress', { label: { tr: 'Hazır', en: 'Ready' }, ratio: 1 });
    this.events.emit('kernel:ready', { modules: this.moduleIds });
  }

  /**
   * Works through modules in the planned order. A module waits only for the providers of the services it names in its manifest;
   * while one waits for a file or a worker, the others go on.
   */
  async #eachReady(order: readonly ModuleManifest[], work: (m: ModuleManifest) => Promise<void>): Promise<void> {
    const providers = new Map<string, Promise<void>>(), all: Promise<void>[] = [];
    for (const m of order) {
      // Providers that come later in the plan belong to a circle of optional services: nobody waits for them.
      const before = [...(m.requires ?? []), ...(m.optional ?? [])].map((s) => providers.get(s));
      const done = Promise.all(before).then(() => work(m));
      for (const s of m.provides ?? []) if (!providers.has(s)) providers.set(s, done);
      all.push(done);
    }
    await Promise.all(all);
  }

  /** Advances one frame. Tests and tools call it directly for deterministic runs. */
  step(realDt: number): void {
    const time = this.time;
    const dt = Math.min(realDt, this.#opts.maxFrameDt ?? 0.1);
    time.frame++;
    this.events.frame = time.frame;
    if (time.paused) {
      time.dt = 0;
      for (const phase of ['update', 'lateUpdate', 'render'] as const) this.#each(phase, dt, true);
    } else {
      const scaled = dt * time.scale;
      time.dt = scaled;
      time.elapsed += scaled;
      this.#accumulator = Math.min(this.#accumulator + scaled, FIXED_DT * MAX_FIXED_STEPS);
      while (this.#accumulator >= FIXED_DT) {
        this.#accumulator -= FIXED_DT;
        this.#each('fixedUpdate', FIXED_DT);
        this.#each('physicsStep', FIXED_DT);
        this.#each('postFixedUpdate', FIXED_DT);
      }
      time.alpha = this.#accumulator / FIXED_DT;
      this.#each('update', scaled);
      this.#each('lateUpdate', scaled);
      this.#each('render', scaled);
    }
    for (const r of this.#running) {
      r.report.frameMs += (r.spent - r.report.frameMs) * 0.05;
      r.spent = 0;
      if (time.frame % STRIKE_WINDOW_FRAMES === 0) r.strikes = 0;
    }
  }

  run(): void {
    this.#last = performance.now();
    const loop = (now: number): void => {
      this.#raf = requestAnimationFrame(loop);
      if (now - this.#last < (this.#opts.minFrameMs?.() ?? 0)) return;
      const dt = Math.max(0, (now - this.#last) / 1000);
      this.#last = now;
      this.step(dt);
    };
    this.#raf = requestAnimationFrame(loop);
  }

  halt(): void {
    cancelAnimationFrame(this.#raf);
  }

  /** Leaves one phase out until the result is called: screenshots load the world without drawing slow software frames. */
  hold(phase: Phase): () => void {
    this.#held.add(phase);
    return () => void this.#held.delete(phase);
  }

  /** Switches a running module off, for debugging. */
  stopModule(id: string): void {
    const r = this.#running.find((x) => x.manifest.id === id);
    if (r) this.#stop(r, 'stopped by hand');
  }

  dispose(): void {
    this.halt();
    for (const r of [...this.#running].reverse()) this.#dispose(r);
    this.#running = [];
    this.services.clear();
  }

  #each(phase: Phase, dt: number, pausedOnly = false): void {
    if (this.#held.has(phase)) return;
    for (const r of this.#running) {
      const hook = r.module[phase];
      if (!hook || (pausedOnly && !r.module.runsWhilePaused)) continue;
      const t = performance.now();
      try {
        hook.call(r.module, dt);
      } catch (error) {
        r.report.errors++;
        r.strikes++;
        if (r.strikes <= 3) this.#log.error(`${r.manifest.id}.${phase} failed:`, error);
        if (r.strikes >= STRIKE_LIMIT) this.#stop(r, phase, error);
      }
      r.spent += performance.now() - t;
    }
  }

  #fail(report: ModuleReport, phase: string, error: unknown): void {
    report.state = 'failed';
    report.reason = `${phase}: ${error instanceof Error ? error.message : String(error)}`;
    report.errors++;
    this.#log.error(`module "${report.id}" failed in ${phase}:`, error);
    this.events.emit('kernel:module-failed', { id: report.id, phase, error });
  }

  #stop(r: Running, phase: string, error?: unknown): void {
    this.#running = this.#running.filter((x) => x !== r);
    if (error === undefined) {
      r.report.state = 'stopped';
      r.report.reason = phase;
    } else {
      this.#fail(r.report, phase, error);
    }
    this.#dispose(r);
  }

  #dispose(r: Running): void {
    try {
      r.module.dispose?.();
    } catch (error) {
      this.#log.error(`${r.manifest.id}.dispose failed:`, error);
    }
  }
}

function blankReport(id: string, state: ModuleReport['state'], reason?: string): ModuleReport {
  return { id, state, reason, loadMs: 0, initMs: 0, startMs: 0, frameMs: 0, errors: 0 };
}
