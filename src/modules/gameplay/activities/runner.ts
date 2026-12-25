import type { GameContext, Npc, PlayerMode } from '@contracts';
import type { ActivityDef, ActivityService } from '@contracts/ext/activities.ts';
import '@contracts/ext/save.ts';
import { Left } from './left.ts';
import type { MakeScreen } from './screen.ts';
import { Session } from './session.ts';
import type { Spot } from './stage.ts';

/** Runs one activity at a time and makes sure that the player is free afterwards, whatever the script did. */
export class Runner implements ActivityService {
  readonly all = new Map<string, ActivityDef>();
  /** Set by the module: the nearest place of an activity. */
  nearest: (def: ActivityDef) => { spot: Spot; host: Npc | null } | null = () => null;
  readonly #ctx: GameContext;
  readonly #screen: MakeScreen;
  #session: Session | null = null;
  #memory: Record<string, Record<string, unknown>> = {};

  constructor(ctx: GameContext, screen: MakeScreen) {
    this.#ctx = ctx;
    this.#screen = screen;
  }

  get active(): string | null {
    return this.#session?.def.id ?? null;
  }

  memory(id: string): Record<string, unknown> {
    return (this.#memory[id] ??= {});
  }

  async start(id: string, at?: { spot: Spot; host: Npc | null }): Promise<void> {
    const def = this.all.get(id), player = this.#ctx.services.get('player');
    if (!def || this.#session || !player.alive || (player.mode !== 'foot' && !(def.mode === 'free' && player.mode === 'vehicle'))) return;
    const { position } = player, here = { spot: { x: position.x, y: position.y, z: position.z, yaw: player.yaw }, host: null };
    const { spot, host } = at ?? this.nearest(def) ?? here;
    // The visit number is part of the save, so a second visit is a new game and a reloaded one is not a repetition.
    const memory = this.memory(id), visit = (typeof memory.visits === 'number' ? memory.visits : 0) + 1, { events } = this.#ctx;
    memory.visits = visit;
    let session: Session | null = null, left = false;
    try {
      session = this.#session = new Session(this.#ctx, def, spot, host, memory, visit, this.#screen);
      if (def.mode !== 'free') session.pose('idle');
      events.emit('activity:started', { id });
      await def.play(session);
    } catch (error) {
      left = error instanceof Left;
      if (!left) this.#ctx.log('activities').error(`${id} broke off`, error);
    } finally {
      session?.end();
      if (this.#session === session) this.#session = null;
      this.#ctx.services.tryGet('save')?.statistics?.add(`activity:${id}`);
      events.emit('activity:ended', { id, left });
    }
  }

  stop(): void {
    this.#session?.end();
    this.#session = null;
  }

  /** Somebody else took the body: death, a teleport, a mission. */
  modeChanged(mode: PlayerMode): void {
    const s = this.#session;
    if (s && s.def.mode !== 'free' && s.posed && mode !== 'activity') this.stop();
  }

  tick(dt: number): void {
    const s = this.#session;
    if (!s) return;
    s.tick(dt);
    if (s.keys.leave) this.stop();
  }

  lateUpdate(dt: number): void {
    this.#session?.lateUpdate(dt);
  }

  save(): unknown {
    return this.#memory;
  }

  load(data: unknown): void {
    this.stop();
    // Objects are filled, not replaced: `live` parts hold on to theirs.
    const saved = (data && typeof data === 'object' ? data : {}) as Record<string, Record<string, unknown>>;
    for (const [id, m] of Object.entries(this.#memory)) if (!(id in saved)) for (const k of Object.keys(m)) delete m[k];
    for (const [id, values] of Object.entries(saved)) {
      const m = this.memory(id);
      for (const k of Object.keys(m)) delete m[k];
      Object.assign(m, values);
    }
  }
}
