import type { AnimationId, AudioService, GameContext, LocalText, ModelBuilderApi, Npc, Rng, SoundHandle, SoundOptions, Unsubscribe, Vec3 } from '@contracts';
import type { ActivityDef, ActivityFrame, ActivityModel, ActivityNote, ActivitySession } from '@contracts/ext/activities.ts';
import type { DialogOptions } from '@contracts/ext/dialog.ts';
import { Keys } from './keys.ts';
import { Frames, Left } from './left.ts';
import { Judge, laneBox, paintRhythm } from './rhythm.ts';
import type { MakeScreen, Screen } from './screen.ts';
import { playNotes, songStart } from './sounds.ts';
import { Stage, toWorld, type Spot } from './stage.ts';

const LANES = ['left', 'down', 'up', 'right'] as const;

/** One stay at an activity: hands the script everything it needs and takes it back. */
export class Session implements ActivitySession {
  readonly game: GameContext;
  readonly def: ActivityDef;
  readonly rng: Rng;
  readonly memory: Record<string, unknown>;
  readonly keys: Keys;
  readonly host: Npc | null;
  readonly #frames = new Frames();
  readonly #stage: Stage;
  readonly #screen: Screen;
  #paint: ((f: ActivityFrame) => void) | null = null;
  #lastBox: ReturnType<typeof laneBox> | null = null;
  readonly #ticks = new Set<(dt: number) => void>();

  constructor(ctx: GameContext, def: ActivityDef, spot: Spot, host: Npc | null, memory: Record<string, unknown>, visit: number, screen: MakeScreen) {
    this.game = ctx;
    this.def = def;
    this.host = host;
    this.memory = memory;
    this.rng = ctx.rng(`activity/${def.id}/${visit}`);
    this.keys = new Keys(ctx, def.mode === 'free');
    this.#stage = new Stage(ctx, def.id, spot);
    this.#screen = screen(ctx, def, this.keys);
  }

  get place(): Readonly<Spot> {
    return this.#stage.spot;
  }

  get over(): boolean {
    return this.#frames.over;
  }

  /** The body is with the activity: when the player's mode changes, somebody took it away. */
  get posed(): boolean {
    return this.#stage.posed;
  }

  tick(dt: number): void {
    this.keys.read();
    if (this.keys.leave) return;
    for (const t of [...this.#ticks]) t(dt);
    this.#frames.tick(dt);
  }

  lateUpdate(dt: number): void {
    this.#stage.lateUpdate(dt);
    this.#screen.paint(dt, this.#paint);
    this.keys.clear();
  }

  end(): void {
    if (this.over) return;
    this.#frames.end();
    this.#ticks.clear();
    this.keys.dispose();
    this.#stage.end();
    this.#screen.dispose();
  }

  frame(): Promise<number> {
    return this.#frames.next();
  }

  async wait(seconds: number): Promise<void> {
    for (let t = seconds; t > 0;) t -= await this.frame();
  }

  draw(paint: ((f: ActivityFrame) => void) | null): void {
    this.#paint = paint;
  }

  line(text: LocalText | null): void {
    if (!this.over) this.#screen.line(text);
  }

  button(text: LocalText | null): void {
    if (!this.over) this.#screen.button(text);
  }

  async ask(dialog: DialogOptions): Promise<number> {
    if (this.over) throw new Left();
    const answer = await (this.game.services.tryGet('dialog')?.ask(dialog) ?? Promise.resolve(-1));
    if (this.over) throw new Left();
    // The press that answered must not play the first move.
    await this.frame();
    return answer;
  }

  async again(text: LocalText, good = false): Promise<boolean> {
    this.sound(good ? 'ui.mission-passed' : 'ui.notify', { bus: 'ui', volume: 0.6 });
    return (await this.ask({ text, options: [{ text: { tr: 'Bir daha', en: 'Once more' } }, { text: { tr: 'Bu kadar yeter', en: 'That will do' } }] })) === 0;
  }

  toast(text: LocalText, icon?: string): void {
    if (this.over) return;
    if (this.def.mode === 'free') this.game.events.emit('ui:toast', { text, icon, seconds: 4 });
    else this.#screen.toast(text);
  }

  say(text: LocalText, seconds = 3.5, speaker?: LocalText): void {
    if (this.over) return;
    if (this.def.mode === 'free') this.game.events.emit('ui:subtitle', { text, seconds });
    else this.#screen.words(text, seconds, speaker);
  }

  pose(animation: AnimationId, opts?: { at?: Vec3; yaw?: number; hold?: string | null }): void {
    if (!this.over) this.#stage.pose(animation, opts);
  }

  look(view: { from: Vec3; to: Vec3; fov?: number; cut?: boolean } | null): void {
    if (!this.over) this.#stage.look(view);
  }

  world(at: Vec3): Vec3 {
    return toWorld(this.#stage.spot, at);
  }

  project(at: Vec3): { x: number; y: number } | null {
    return this.#stage.project(at);
  }

  model(key: string, draw: (b: ModelBuilderApi) => void, at?: Vec3, yaw?: number): ActivityModel {
    return this.#stage.model(key, draw, at, yaw);
  }

  person(archetype: string, at: Vec3, yaw: number, animation?: AnimationId): Npc | null {
    return this.#stage.person(archetype, at, yaw, animation);
  }

  sound(id: string, opts?: SoundOptions): SoundHandle | null {
    if (this.over) return null;
    const handle = this.game.services.tryGet('audio')?.play(id, opts) ?? null;
    if (handle && opts?.loop) this.own(() => handle.stop(0.3));
    return handle;
  }

  song(notes: readonly ActivityNote[]): { readonly time: number; stop(): void } {
    const audio: AudioService | undefined = this.game.services.tryGet('audio'), handle = audio && playNotes(audio, notes);
    let time = -0.08;
    const tick = (dt: number): void => {
      time += dt;
      const c = audio?.context;
      if (!c || c.state !== 'running' || !handle?.playing || !songStart()) return;
      const heard = c.currentTime - songStart(), off = heard - time;
      time = Math.abs(off) > 0.06 ? heard : time + off * 0.1;
    };
    const stop = (): void => {
      this.#ticks.delete(tick);
      handle?.stop(0.1);
    };
    this.#ticks.add(tick);
    this.own(stop);
    return { get time() {
      return time;
    }, stop };
  }

  async rhythm(notes: readonly ActivityNote[], opts: { onHit?(lane: number, quality: number): void } = {}): Promise<{ hits: number; total: number; best: number; score: number }> {
    const judge = new Judge(notes), song = this.song(notes), pressed = [-9, -9, -9, -9], end = Math.max(0, ...notes.map((n) => n.at + n.length)) + 0.6;
    this.draw((f) => {
      this.#lastBox = laneBox(f);
      paintRhythm(f, judge, song.time, pressed);
    });
    while (song.time < end) {
      await this.frame();
      judge.pass(song.time);
      const touched = this.#touchedLane();
      for (const [lane, key] of LANES.entries()) {
        if (!(touched === null ? this.keys.hit(key) : touched === lane)) continue;
        pressed[lane] = song.time;
        opts.onHit?.(lane, judge.press(lane, song.time));
      }
    }
    song.stop();
    this.draw(null);
    return { hits: judge.hits, total: judge.beats.length, best: judge.best, score: judge.score };
  }

  /** Null = nobody touches the picture; -1 = beside the lanes. */
  #touchedLane(): number | null {
    const p = this.keys.pointer, box = this.#lastBox;
    if (!p?.down || !box) return null;
    if (!p.hit) return -1;
    const lane = Math.floor((p.x - box.x) / box.lane);
    return lane >= 0 && lane < 4 ? lane : -1;
  }

  pay(amount: number, reason: string): boolean {
    const wallet = this.game.services.tryGet('economy');
    if (!wallet || wallet.spend(amount, reason)) return true;
    this.sound('ui.error', { bus: 'ui' });
    this.toast({ tr: 'Paran yetmiyor', en: 'Not enough money' });
    return false;
  }

  earn(amount: number, reason: string): void {
    if (!this.over && amount > 0) this.game.services.tryGet('economy')?.earn(Math.round(amount), reason);
  }

  record(value: number, better: 'high' | 'low' = 'high'): boolean {
    const old = this.memory.best;
    if (typeof old === 'number' && (better === 'high' ? value <= old : value >= old)) return false;
    this.memory.best = value;
    return typeof old === 'number' || value > 0;
  }

  own(off: Unsubscribe): void {
    if (this.over) off();
    else this.#stage.own(off);
  }
}
