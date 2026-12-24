import type { GameContext, LocalText, MissionDef, MissionService, Unsubscribe } from '@contracts';
import type { MissionWait } from '@contracts/ext/missions.ts';
import '@contracts/ext/save.ts';
import { Records } from './records.ts';
import { Attempt, type Progress, type Result, type Tools } from './run/attempt.ts';
import { Leftovers } from './run/leftovers.ts';
import type { StageView } from './view/stage-view.ts';

interface Saved {
  done?: Record<string, number>;
  universe?: string;
  records?: unknown;
}

/** The list of all missions, the one that runs, and what has been achieved. */
export class Missions implements MissionService {
  readonly all = new Map<string, MissionDef>();
  universe = 'main';
  readonly records = new Records();
  readonly leftovers: Leftovers;
  readonly #ctx: GameContext;
  readonly #view: StageView;
  readonly #done = new Map<string, number>();
  #attempt: Attempt | null = null;
  #active: MissionDef | null = null;
  #second = 0;

  constructor(ctx: GameContext, view: StageView) {
    this.#ctx = ctx;
    this.#view = view;
    this.leftovers = new Leftovers(ctx);
  }

  register(def: MissionDef): Unsubscribe {
    if (this.all.has(def.id)) this.#ctx.log('missions').warn(`two missions are called ${def.id}`);
    this.all.set(def.id, def);
    return () => {
      if (this.#active === def) this.skip();
      this.all.delete(def.id);
    };
  }

  get active(): MissionDef | null {
    return this.#active;
  }
  get attempt(): Attempt | null {
    return this.#attempt;
  }
  get waiting(): readonly MissionWait[] {
    return this.#attempt?.waits.list ?? [];
  }

  isDone(id: string): boolean {
    return this.#done.has(id);
  }
  timesDone(id: string): number {
    return this.#done.get(id) ?? 0;
  }
  record(id: string) {
    return this.records.get(id);
  }

  /** Can be started now: right universe, everything before it done, all modules here. */
  open(def: MissionDef): boolean {
    const { services } = this.#ctx;
    if ((def.universe ?? this.universe) !== this.universe) return false;
    if (def.requires?.some((id) => !this.isDone(id)) || def.needs?.some((s) => !services.has(s))) return false;
    return !this.isDone(def.id) || def.repeatable || (def.kind !== 'tutorial' && def.kind !== 'story');
  }

  /** Runs until it is done or given up; "try again" happens inside. `known` starts in the middle, for pictures and tests. */
  async start(id: string, known: readonly string[] = []): Promise<Result> {
    const def = this.all.get(id), { events } = this.#ctx, log = this.#ctx.log('missions');
    if (!def) {
      log.warn(`there is no mission ${id}`);
      return 'failed';
    }
    if (this.#active) return 'failed';
    this.#active = def;
    events.emit('mission:started', { id });
    const progress: Progress = { steps: new Set(known), memory: {}, resume: null };
    let result: Result;
    for (;;) {
      const tools: Tools = { view: this.#view, records: this.records, leftovers: this.leftovers };
      const attempt = (this.#attempt = new Attempt(this.#ctx, def, progress, tools));
      result = await attempt.play();
      attempt.clean();
      this.#attempt = null;
      if (result !== 'failed' || !(await this.#again(attempt.reason, progress))) break;
      await this.#back(progress);
    }
    if (result === 'done' || (result === 'skipped' && (def.kind === 'tutorial' || def.kind === 'story'))) this.#done.set(id, this.timesDone(id) + 1);
    if (result === 'done') this.#reward(def);
    this.#active = null;
    events.emit('mission:ended', { id, result });
    this.#ctx.services.tryGet('save')?.requestAutosave?.(`mission ${id}`);
    return result;
  }

  #reward(def: MissionDef): void {
    const { services } = this.#ctx;
    if (def.reward?.money) services.tryGet('economy')?.earn(def.reward.money, `job:${def.id}`);
    for (const item of def.reward?.items ?? []) services.tryGet('inventory')?.add(item);
  }

  async #again(reason: LocalText | null, progress: Progress): Promise<boolean> {
    const dialog = this.#ctx.services.tryGet('dialog'), player = this.#ctx.services.tryGet('player');
    if (!dialog) return false;
    // First the hospital, then the question.
    if (player && !player.alive) await new Promise<void>((done) => void this.#ctx.events.once('player:respawned', () => done()));
    const why = reason ?? { tr: 'Olmadı.', en: 'That did not work out.' }, on = progress.steps.size > 0;
    return (await dialog.ask({
      text: why,
      options: [on ? { text: { tr: 'Kaldığım yerden dene', en: 'Try again from here' } } : { text: { tr: 'Tekrar dene', en: 'Try again' } }, { text: { tr: 'Boş ver', en: 'Leave it' } }],
    })) === 0;
  }

  async #back(progress: Progress): Promise<void> {
    const { services } = this.#ctx, player = services.tryGet('player'), at = progress.resume;
    if (!player || !at || Math.hypot(player.position.x - at.position[0], player.position.z - at.position[2]) < 25) return;
    if (player.vehicle) services.tryGet('vehicles')?.leave(player);
    const work = player.teleport(at.position, at.yaw);
    await (services.tryGet('loading')?.during(work) ?? work);
  }

  skip(): void {
    this.#attempt?.end('skipped');
  }

  tick(dt: number): void {
    this.#attempt?.tick(dt);
    if ((this.#second -= dt) > 0) return;
    this.#second = 1;
    this.leftovers.tick();
  }

  save(): unknown {
    return { done: Object.fromEntries(this.#done), universe: this.universe, records: this.records.save() } satisfies Saved;
  }

  load(data: unknown): void {
    const { done = {}, universe, records } = (data ?? {}) as Saved;
    this.skip();
    this.#done.clear();
    for (const [id, n] of Object.entries(done)) if (Number.isFinite(n)) this.#done.set(id, n);
    this.universe = typeof universe === 'string' ? universe : 'main';
    this.records.load(records);
  }

  dispose(): void {
    this.#attempt?.end('skipped');
    this.#attempt?.clean();
  }
}
