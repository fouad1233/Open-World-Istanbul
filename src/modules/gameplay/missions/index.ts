import type { GameContext, GameModule, MissionDef, Unsubscribe } from '@contracts';
import '@contracts/ext/missions.ts';
import '@contracts/ext/menus.ts';
import { Missions } from './missions.ts';
import { missionPage } from './page.ts';
import { StartPoints } from './start-points.ts';
import { GameView } from './view/game-view.ts';

/** `src/content/missions/<pack>/index.ts`, default export: a list. Loaded after the start of the game. */
const packs = import.meta.glob<MissionDef[]>('/src/content/missions/*/index.ts', { import: 'default' });

/** Seconds the skip key is held to give up a job. */
const HOLD = 1;

class MissionModule {
  readonly missions: Missions;
  readonly #ctx: GameContext;
  readonly #view: GameView;
  readonly #points: StartPoints;
  readonly #off: Unsubscribe[] = [];
  #held = 0;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    this.#view = new GameView(ctx);
    this.missions = new Missions(ctx, this.#view);
    this.#points = new StartPoints(ctx, this.missions, this.#view);
  }

  async start(): Promise<void> {
    const { services, events, debug, params } = this.#ctx, { missions } = this, log = this.#ctx.log('missions');
    const lists = await Promise.all(Object.entries(packs).map(([path, load]) => load().catch((error: unknown) => {
      log.error(`${path} could not be loaded`, error);
      return [];
    })));
    for (const def of lists.flat()) this.#off.push(missions.register(def));
    this.#off.push(
      events.on('game:started', ({ fresh }) => void (fresh && this.#offerTutorial())),
      events.on('save:loaded', () => missions.skip()),
      debug.value('missions', 'running', () => missions.active?.id ?? 'none'),
      debug.value('missions', 'waits for', () => missions.waiting.map((w) => w.kind).join(', ') || '-'),
      debug.value('missions', 'left behind', () => missions.leftovers.count),
      debug.value('missions', 'start points', () => this.#points.count),
      debug.action('missions', 'end as done', () => missions.attempt?.end('done')),
      debug.action('missions', 'end as failed', () => missions.attempt?.end('failed')),
    );
    const section = services.tryGet('save')?.section('missions', { save: () => missions.save(), load: (d) => missions.load(d) });
    if (section) this.#off.push(section);
    const page = services.tryGet('menus')?.addPage(missionPage(this.#ctx, missions));
    if (page) this.#off.push(page);
    // `?mission=race-walls&steps=a,b` starts at once, the named steps count as finished.
    const wanted = params.get('mission'), go = (): void => void missions.start(wanted!, params.get('steps')?.split(',') ?? []);
    if (!wanted) return;
    if (services.has('menus') && !params.has('shot')) this.#off.push(events.once('game:started', go));
    else go();
  }

  async #offerTutorial(): Promise<void> {
    const { missions } = this, def = [...missions.all.values()].find((d) => d.kind === 'tutorial'), dialog = this.#ctx.services.tryGet('dialog');
    if (!def || !dialog || missions.active || ['shot', 'mission'].some((p) => this.#ctx.params.has(p))) return;
    const off = this.#skipCloses();
    const answer = await dialog.ask({
      text: { tr: 'İstanbul\'a hoş geldin! Dört dakikada şehrin yolunu yordamını gösterelim mi?', en: 'Welcome to Istanbul! Shall we show you the ropes? It takes four minutes.' },
      options: [{ text: { tr: 'Olur, göster', en: 'Yes, show me' } }, { text: { tr: 'Eğitimi geç', en: 'Skip the tutorial' } }],
    });
    off();
    if (answer === 0) await missions.start(def.id);
  }

  /** The skip key sleeps while a dialog is open, but whoever presses it here means exactly this. */
  #skipCloses(): Unsubscribe {
    const input = this.#ctx.services.tryGet('input'), codes = input?.bindings().skip ?? [];
    const key = (e: KeyboardEvent): void => {
      if (codes.includes(e.code)) input?.inject('missions', { actions: { cancel: true } });
    };
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      input?.inject('missions', null);
    };
  }

  update(dt: number): void {
    const { missions } = this, input = this.#ctx.services.tryGet('input'), active = missions.active;
    if (active && input) {
      this.#held = input.down('skip') ? this.#held + dt : 0;
      if (active.kind === 'tutorial' ? input.pressed('skip') : this.#held > HOLD) missions.skip();
    }
    missions.tick(dt);
    this.#points.tick(dt);
  }

  lateUpdate(dt: number): void {
    this.#view.update(dt);
  }

  dispose(): void {
    for (const off of this.#off) off();
    this.missions.dispose();
    this.#points.clear();
    this.#view.dispose();
  }
}

let module: MissionModule | null = null;

export default {
  init(ctx) {
    module = new MissionModule(ctx);
    ctx.services.provide('missions', module.missions);
  },
  start: () => module?.start(),
  update: (dt) => module?.update(dt),
  lateUpdate: (dt) => module?.lateUpdate(dt),
  dispose() {
    module?.dispose();
    module = null;
  },
} satisfies GameModule;
