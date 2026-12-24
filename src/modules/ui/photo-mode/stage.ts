/** Everything photo mode changes in the world, and puts back when it closes: clock, light, people, the body of the player. */
import type { GameContext, Unsubscribe, WeatherId } from '@contracts';
import '@contracts/ext/characters.ts';
import '@contracts/ext/environment.ts';
import '@contracts/ext/player.ts';
import type { PoseDef } from './poses.ts';

/** Speed of the clock while a frame has to pass so that a change shows: nobody moves a visible bit. */
const CREEP = 1e-4;
/** Seconds a new pose has to get into. */
const MOVE = 0.45;

export class Stage {
  readonly #ctx: GameContext;
  readonly #undo: Unsubscribe[] = [];
  readonly #scale: number;
  readonly #hidden = new Set<{ visible: boolean }>();
  #body: { end(): void } | null = null;
  #frames = 0;
  #until = 0;
  #pose: PoseDef | null = null;
  #yaw = 0;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    const { time, services } = ctx, environment = services.tryGet('environment'), player = services.tryGet('player');
    this.#scale = time.scale;
    this.#yaw = player?.character.yaw ?? 0;
    if (environment) {
      const { timeOfDay, weather } = environment;
      let changed = false;
      this.setHour = (h) => {
        changed = true;
        environment.setTime(h);
        this.tick(2);
      };
      this.setWeather = (id) => {
        changed = true;
        environment.setWeather(id, 0);
        this.tick(3);
      };
      this.#undo.push(() => {
        if (!changed) return;
        environment.setTime(timeOfDay);
        environment.setWeather(weather, 0);
      });
    }
    if (player) this.#undo.push(player.lock('photo'), () => {
      player.character.visible = true;
      player.character.lookAt(null);
    });
    time.paused = true;
  }

  setHour: (hours: number) => void = () => {};
  setWeather: (id: WeatherId) => void = () => {};

  /** Lets this many frames pass almost without time, and more until `seconds` of real time are over. */
  tick(frames: number, seconds = 0): void {
    this.#frames = Math.max(this.#frames, frames);
    this.#until = Math.max(this.#until, performance.now() + seconds * 1000);
  }

  get still(): boolean {
    return this.#frames === 0;
  }

  /** First thing in a frame. */
  before(): void {
    const { time } = this.#ctx;
    if (!this.#frames || !time.paused) return;
    time.scale = CREEP;
    time.paused = false;
  }

  /** After all updates. */
  after(): void {
    const { time } = this.#ctx;
    if (time.paused) return;
    this.#frames--;
    if (this.#frames > 0 || performance.now() < this.#until) return void (this.#frames = Math.max(1, this.#frames));
    this.#frames = 0;
    time.paused = true;
    time.scale = this.#scale;
  }

  get canPose(): boolean {
    const mode = this.#ctx.services.tryGet('player')?.mode;
    return mode === 'foot' || this.#body !== null;
  }

  pose(def: PoseDef): void {
    this.#pose = def;
    this.#strike();
  }

  get yaw(): number {
    return this.#yaw;
  }

  set yaw(yaw: number) {
    this.#yaw = yaw;
    if (!this.#pose) return;
    this.#strike();
  }

  #strike(): void {
    const player = this.#ctx.services.tryGet('player'), def = this.#pose;
    if (!player || !def || !this.canPose) return;
    const { x, y, z } = player.position;
    this.#body?.end();
    this.#body = player.beginActivity('photo', { position: [x, y, z], yaw: this.#yaw, animation: def.animation, ...(def.hold && { hold: def.hold }) });
    // The clock creeps, so the clip has to run that much faster to get to its best moment. Its data may come from a worker first.
    const speed = def.at / (MOVE * CREEP), { character } = player;
    character.yaw = this.#yaw;
    if (character.playClip) character.playClip(def.clip ?? def.animation, { fade: 0, speed });
    else character.play(def.animation, { fade: 0, speed });
    this.tick(3, MOVE);
  }

  showPlayer(on: boolean): void {
    const character = this.#ctx.services.tryGet('player')?.character;
    if (!character) return;
    character.visible = on;
    this.tick(2);
  }

  showPeople(on: boolean): void {
    this.#show(on, [...(this.#ctx.services.tryGet('npcs')?.all ?? [])].map((n) => n.handle));
    this.tick(2);
  }

  showVehicles(on: boolean): void {
    const { services } = this.#ctx, mine = services.tryGet('player')?.vehicle;
    this.#show(on, [...(services.tryGet('vehicles')?.all ?? [])].filter((v) => v !== mine).map((v) => v.model.root));
  }

  #show(on: boolean, things: ReadonlyArray<{ visible: boolean }>): void {
    for (const t of things) {
      if (on && this.#hidden.delete(t)) t.visible = true;
      else if (!on && t.visible) {
        t.visible = false;
        this.#hidden.add(t);
      }
    }
  }

  dispose(): void {
    for (const t of this.#hidden) t.visible = true;
    this.#body?.end();
    for (const undo of this.#undo) undo();
    const { time } = this.#ctx;
    time.scale = this.#scale;
    time.paused = false;
  }
}
