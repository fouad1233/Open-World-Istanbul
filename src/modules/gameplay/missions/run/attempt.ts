import type {
  ActionId, AxisId, GameContext, GameEventMap, LocalText, MissionContext, MissionDef, Npc, Point3, Unsubscribe, Vec3, Vehicle,
} from '@contracts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/hud.ts';
import '@contracts/ext/loading.ts';
import type { MissionPlace, MissionTimer, MissionWait, RaceCourse, RaceResult, Medal } from '@contracts/ext/missions.ts';
import type { Records } from '../records.ts';
import { runRace } from '../race/race.ts';
import type { MarkLook, StageView } from '../view/stage-view.ts';
import { Belongings } from './belongings.ts';
import type { Leftovers } from './leftovers.ts';
import { landing, leap, react, wrestle } from './feats.ts';
import { Places } from './places.ts';
import { Ride } from './ride-watch.ts';
import { Ended, quiet, Waits } from './waits.ts';
import { countdown, readingTime, withKeys } from './words.ts';

export type Result = 'done' | 'failed' | 'skipped';

/** What "try again" keeps. */
export interface Progress {
  steps: Set<string>;
  memory: Record<string, number | string | boolean>;
  /** Where the running step began. */
  resume: { position: Vec3; yaw: number; ride: string | null } | null;
}

export interface Tools {
  view: StageView;
  records: Records;
  leftovers: Leftovers;
}

const COLORS: Record<MarkLook, string> = { start: '#ffcf4a', goal: '#ffcf4a', check: '#4ad7ff', finish: '#ffffff', target: '#ff6a4a', ring: '#4ad7ff' };
const WRECK: LocalText = { tr: 'Araç hurdaya çıktı.', en: 'The vehicle is a wreck.' };
const BACK: LocalText = { tr: 'Araca geri dön', en: 'Get back into the vehicle' };

/** One try at a mission: the context its script works with. Nothing in here outlives `clean()`. */
export class Attempt implements MissionContext {
  readonly game: GameContext;
  readonly def: MissionDef;
  readonly tools: Tools;
  readonly waits = new Waits();
  readonly places: Places;
  readonly things: Belongings;
  readonly memory: Progress['memory'];
  reason: LocalText | null = null;
  readonly #progress: Progress;
  readonly #retry: boolean;
  readonly #ticks = new Set<(dt: number) => void>();
  readonly #end: Promise<Result>;
  #finish!: (r: Result) => void;
  #result: Result | null = null;
  #ride: Vehicle | null = null;

  constructor(game: GameContext, def: MissionDef, progress: Progress, tools: Tools) {
    this.game = game;
    this.def = def;
    this.tools = tools;
    this.places = new Places(game);
    this.memory = progress.memory;
    this.#progress = progress;
    this.#retry = progress.resume !== null;
    const log = game.log('missions');
    this.things = new Belongings((error) => log.error(`${def.id}: clean-up`, error));
    this.#end = new Promise((r) => (this.#finish = r));
    this.own(game.events.on('player:died', () => this.end('failed', { tr: 'Hastanelik oldun.', en: 'You ended up in hospital.' })));
  }

  get aborted(): boolean {
    return this.#result !== null;
  }

  get player() {
    return this.game.services.tryGet('player');
  }

  /** Never rejects. */
  async play(): Promise<Result> {
    const script = (async (): Promise<Result> => {
      try {
        await this.def.run(this);
        return 'done';
      } catch (error) {
        if (!(error instanceof Ended)) {
          this.game.log('missions').error(`${this.def.id} stopped by an error`, error);
          this.reason = { tr: 'Bir aksilik oldu, sonra yine dene.', en: 'Something went wrong. Try again later.' };
        }
        return 'failed';
      }
    })();
    // A script may hang in something of its own; the end does not wait for it.
    const result = await Promise.race([script, this.#end]);
    this.end(result);
    return this.#result!;
  }

  end(result: Result, reason?: LocalText): void {
    if (this.#result) return;
    this.#result = result;
    this.reason ??= reason ?? null;
    this.waits.end();
    this.#finish(result);
  }

  clean(): void {
    this.end('failed');
    this.things.clear();
    this.#ticks.clear();
    this.game.events.emit('ui:objective', { text: null });
  }

  tick(dt: number): void {
    for (const t of [...this.#ticks]) {
      if (this.aborted) return;
      t(dt);
    }
    if (!this.aborted) this.waits.tick(dt);
  }

  #alive(): void {
    if (this.aborted) throw new Ended();
  }

  say(speaker: string, text: LocalText, seconds = readingTime(text)): Promise<void> {
    if (!this.aborted) this.game.events.emit('ui:subtitle', { speaker, text: this.words(text), seconds });
    return this.wait(seconds);
  }

  words(text: LocalText): LocalText {
    return withKeys(text, this.game.services.tryGet('input')?.device);
  }

  objective(text: LocalText): void {
    this.#alive();
    this.game.events.emit('ui:objective', { text: this.words(text) });
  }

  help(text: LocalText, seconds = readingTime(text) + 1): Promise<void> {
    if (!this.aborted) this.game.events.emit('ui:help', { text: this.words(text), seconds });
    return this.wait(seconds);
  }

  sound(id: string): void {
    this.game.services.tryGet('audio')?.play(id, { bus: 'ui' });
  }

  wait(seconds: number): Promise<void> {
    let left = seconds;
    return this.waits.ask<void>({ kind: 'time' }, (dt) => ((left -= dt) <= 0 ? null! : undefined));
  }

  until(condition: () => boolean, opts: { timeout?: number } = {}): Promise<void> {
    let left = opts.timeout ?? Infinity;
    return this.waits.ask<void>({ kind: 'until' }, (dt) => (condition() || (left -= dt) <= 0 ? null! : undefined));
  }

  during<T>(work: Promise<T>): Promise<T> {
    let state: { value: T } | { error: unknown } | null = null;
    work.then((value) => (state = { value }), (error: unknown) => (state = { error }));
    return quiet(this.waits.ask({ kind: 'until' }, () => state ?? undefined).then((s) => {
      if ('error' in s) throw s.error;
      return s.value;
    }));
  }

  async choose(question: LocalText, options: readonly LocalText[]): Promise<number> {
    this.#alive();
    const dialog = this.game.services.tryGet('dialog');
    if (!dialog) return 0;
    return this.waits.ask({ kind: 'choice' }, watch(dialog.ask({ text: this.words(question), options: options.map((text) => ({ text })), cancellable: false }).then((n) => Math.max(0, n))));
  }

  own<T extends { dispose(): void } | Unsubscribe>(thing: T): T {
    this.things.add(thing);
    return thing;
  }

  fail(reason: LocalText): never {
    this.end('failed', reason);
    throw new Ended();
  }

  async step(id: string, body: () => Promise<void>): Promise<void> {
    this.#alive();
    const { steps } = this.#progress, p = this.player;
    if (steps.has(id)) return;
    if (p) this.#progress.resume = { position: [p.position.x, p.position.y, p.position.z], yaw: p.yaw, ride: p.vehicle && p.vehicle === this.#ride ? p.vehicle.def.id : null };
    await body();
    this.#alive();
    steps.add(id);
  }

  point(at: MissionPlace): Vec3 {
    return this.places.point(at);
  }
  road(at: MissionPlace, headingDeg?: number): { position: Vec3; yaw: number } {
    return this.places.road(at, headingDeg);
  }
  way(from: MissionPlace, to: MissionPlace): number {
    return this.places.way(from, to);
  }

  /** Column, blip and guidance of the map to one place. */
  guide(at: () => Vec3, look: MarkLook, radius: number, opts: { column?: boolean; way?: boolean } = {}): { remove: Unsubscribe; move(): void } {
    const { services } = this.game, [x, y, z] = at(), spot: Point3 = { x, y, z }, map = services.tryGet('map');
    const mark = opts.column === false ? null : this.tools.view.mark(spot, look, radius);
    const off = map?.addBlip({ position: spot, icon: 'mission', color: COLORS[look], sticky: true });
    const waypoint = map && (opts.way ?? this.#far(at())) ? { x, z } : null;
    if (waypoint) map!.setWaypoint(waypoint);
    const remove = this.things.add(() => {
      mark?.remove();
      off?.();
      // The player may have chosen another goal in the meantime.
      if (waypoint && map!.waypoint?.x === waypoint.x && map!.waypoint.z === waypoint.z) map!.setWaypoint(null);
    });
    return {
      remove,
      move: () => {
        [spot.x, spot.y, spot.z] = at();
        if (mark) Object.assign(mark.position, spot);
      },
    };
  }

  #far([x, , z]: Vec3): boolean {
    const p = this.player?.position;
    return !!p && Math.hypot(p.x - x, p.z - z) > 120;
  }

  distance(at: Vec3): number {
    const p = this.player?.position;
    return p ? Math.hypot(p.x - at[0], p.z - at[2]) : Infinity;
  }

  /** A mark stays while `check` has no answer. */
  async #with<T>(wait: MissionWait, at: () => Vec3, look: MarkLook, radius: number, check: (dt: number) => T | undefined, column = true): Promise<T> {
    this.#alive();
    const g = this.guide(at, look, radius, { column });
    try {
      return await this.waits.ask(wait, (dt) => {
        g.move();
        return check(dt);
      });
    } finally {
      g.remove();
    }
  }

  goTo(at: MissionPlace, opts: { radius?: number; inVehicle?: boolean; text?: LocalText } = {}): Promise<void> {
    return quiet(this.#reach(at, opts, false));
  }

  stopAt(at: MissionPlace, opts: { radius?: number; text?: LocalText } = {}): Promise<void> {
    return quiet(this.#reach(at, { inVehicle: true, ...opts }, true));
  }

  async #reach(at: MissionPlace, opts: { radius?: number; inVehicle?: boolean; text?: LocalText }, stand: boolean): Promise<void> {
    this.#alive();
    const live = this.places.live(at), radius = opts.radius ?? (opts.inVehicle ? 7 : 2.5), ride = this.#ride;
    let out = false;
    const aim = (): Vec3 => (out && ride ? [ride.position.x, ride.position.y, ride.position.z] : live());
    if (opts.text) this.objective(opts.text);
    await this.#with<null>({ kind: stand ? 'stop' : 'goto', at: aim, radius, vehicle: ride ?? undefined }, aim, 'goal', radius, () => {
      const v = this.player?.vehicle, away = !!opts.inVehicle && !v && !!ride;
      if (away !== out) {
        out = away;
        if (opts.text || away) this.objective(away ? BACK : opts.text!);
      }
      if (opts.inVehicle && !v) return undefined;
      return this.distance(live()) < radius && (!stand || Math.abs(v!.speed) < 0.9) ? null : undefined;
    });
    this.sound('ui.notify');
  }

  async use(at: MissionPlace, prompt: LocalText, opts: Parameters<MissionContext['use']>[2] = {}): Promise<void> {
    this.#alive();
    const live = this.places.live(at), [x, y, z] = live(), position: Point3 = { x, y: y + 0.9, z }, radius = opts.radius ?? 2.2;
    let used = false;
    const item = { id: `mission-${this.def.id}`, position, radius, prompt: this.words(prompt), priority: 20, hold: opts.hold, modes: opts.modes, use: () => void (used = true) };
    const off = this.things.add(this.game.services.tryGet('interaction')?.add(item as never) ?? (() => {}));
    if (opts.text) this.objective(opts.text);
    try {
      await this.#with<null>({ kind: 'use', at: live, radius, use: item }, () => {
        const p = live();
        position.x = p[0];
        position.y = p[1] + 0.9;
        position.z = p[2];
        return p;
      }, 'goal', Math.min(radius, 1.1), () => (used ? null : undefined), opts.column !== false);
    } finally {
      off();
    }
  }

  async vehicle(id: string, at: MissionPlace, opts: Parameters<MissionContext['vehicle']>[2] = {}): Promise<Vehicle> {
    this.#alive();
    const vehicles = this.game.services.tryGet('vehicles');
    if (!vehicles) this.fail({ tr: 'Şehirde araç kalmamış.', en: 'There are no vehicles in town.' });
    const back = this.#retry && opts.ride && this.#progress.resume?.ride === id ? this.#progress.resume : null;
    const position = back?.position ?? this.point(at), yaw = back?.yaw ?? (-(opts.headingDeg ?? 0) * Math.PI) / 180;
    const v = await this.during(vehicles.spawn(id, { position, yaw, mode: back ? 'dynamic' : 'parked', color: opts.color, livery: opts.livery, tags: ['owned', 'mission', ...(opts.tags ?? [])] }).then((made) => {
      // Finished after the end: nobody would take it away.
      if (this.aborted) vehicles.despawn(made);
      else this.things.add(() => this.tools.leftovers.vehicle(made));
      return made;
    }));
    if (opts.ride) {
      this.#ride = v;
      this.guard(() => v.health <= 0 || !v.alive, WRECK);
      if (back) this.player?.enterVehicle(v, 'driver');
    }
    return v;
  }

  person(archetype: string, at: MissionPlace, opts: { headingDeg?: number; activity?: string } = {}): Promise<Npc | null> {
    this.#alive();
    const npc = this.game.services.tryGet('npcs')?.spawn({ archetype, position: this.point(at), yaw: (-(opts.headingDeg ?? 0) * Math.PI) / 180, activity: opts.activity ?? 'idle', persistent: true, tags: ['mission'] }) ?? null;
    if (npc) this.things.add(() => this.tools.leftovers.person(npc));
    return Promise.resolve(npc);
  }

  async getIn(who: Npc | null, vehicle: Vehicle): Promise<void> {
    this.#alive();
    const seat = vehicle.def.seats.find((s) => s.role === 'passenger' && !vehicle.occupants.has(s.id))?.id;
    if (!who || !seat) return this.wait(1.2);
    const inside = (): boolean => [...vehicle.occupants.values()].includes(who);
    who.command({ type: 'enter', vehicle, seat });
    await this.until(inside, { timeout: 7 });
    if (!inside()) this.game.services.tryGet('vehicles')?.enter(who, vehicle, seat);
  }

  getOut(who: Npc | null, vehicle: Vehicle): void {
    if (!who || !vehicle.occupants.size) return;
    this.game.services.tryGet('vehicles')?.leave(who);
    who.release();
  }

  board(vehicle: Vehicle, text: LocalText = { tr: `${vehicle.def.model} seni bekliyor: {enter-exit} ile bin`, en: `Your ${vehicle.def.model} is waiting: get in with {enter-exit}` }): Promise<void> {
    if (this.player?.vehicle === vehicle) return this.wait(0);
    this.objective(text);
    const at = (): Vec3 => [vehicle.position.x, vehicle.position.y, vehicle.position.z];
    return quiet(this.#with<void>({ kind: 'board', at, vehicle }, at, 'goal', vehicle.radius, () => (this.player?.vehicle === vehicle ? null! : undefined)));
  }

  alight(text: LocalText = { tr: 'Araçtan in: {enter-exit}', en: 'Get out: {enter-exit}' }): Promise<void> {
    if (!this.player?.vehicle) return this.wait(0);
    this.objective(text);
    return this.waits.ask<void>({ kind: 'alight' }, () => (this.player?.vehicle ? undefined : null!));
  }

  press(keys: ReadonlyArray<ActionId | AxisId>, opts: { text?: LocalText; seconds?: number } = {}): Promise<void> {
    if (opts.text) this.objective(opts.text);
    const input = this.game.services.tryGet('input');
    let left = opts.seconds ?? 0, once = false;
    return this.waits.ask<void>({ kind: 'press', keys }, (dt) => {
      // An id that is no axis reads 0 there, and the other way round.
      const on = !input || keys.some((k) => input.down(k as ActionId) || Math.abs(input.axis(k as AxisId) || 0) > 0.3);
      if (on) {
        once = true;
        left -= dt;
      }
      return once && left <= 0 ? null! : undefined;
    });
  }

  wrestle(strength: number, opts?: { text?: LocalText }): Promise<boolean> {
    return wrestle(this, strength, opts?.text);
  }
  react(key: ActionId, opts: { text: LocalText; within: number }): Promise<boolean> {
    return react(this, key, opts);
  }
  leap(metres: number, opts?: { text?: LocalText }): Promise<{ metres: number; seconds: number }> {
    return leap(this, metres, opts?.text);
  }
  landing(at: MissionPlace, opts: { radius: number; text?: LocalText }): Promise<number> {
    return landing(this, at, opts);
  }
  race(course: RaceCourse): Promise<RaceResult> {
    return runRace(this, course);
  }

  async event<K extends keyof GameEventMap>(name: K, filter: (p: GameEventMap[K]) => boolean = () => true, opts: { text?: LocalText; timeout?: number } = {}): Promise<GameEventMap[K] | null> {
    this.#alive();
    if (opts.text) this.objective(opts.text);
    let got: GameEventMap[K] | null = null, left = opts.timeout ?? Infinity;
    const off = this.things.add(this.game.events.on(name, (p) => {
      if (!got && filter(p)) got = p;
    }));
    try {
      await this.waits.ask({ kind: 'event', event: name }, (dt) => (got || (left -= dt) <= 0 ? true : undefined));
      return got;
    } finally {
      off();
    }
  }

  async teleport(at: MissionPlace, opts: { headingDeg?: number; title?: LocalText } = {}): Promise<void> {
    this.#alive();
    const { services } = this.game, player = this.player;
    if (!player) return;
    const [x, y, z] = this.point(at), yaw = opts.headingDeg === undefined ? undefined : (-opts.headingDeg * Math.PI) / 180;
    // Two numbers: the height is known only when the tiles are there.
    const work = player.teleport(at.length === 3 ? [x, y, z] : { x, z }, yaw), loading = services.tryGet('loading');
    await this.during(loading ? loading.during(work, { title: opts.title }) : work);
  }

  timer(seconds: number, opts: { label: LocalText; late?: LocalText }): MissionTimer {
    this.#alive();
    let left = seconds, used = 0;
    const row = this.tools.view.row(opts.label, () => countdown(left), { big: true, alarm: () => left < 10 });
    const tick = (dt: number): void => {
      left -= dt;
      used += dt;
      if (left > 0) return;
      left = 0;
      if (opts.late) this.end('failed', opts.late);
    };
    this.#ticks.add(tick);
    const stop = this.things.add(() => {
      row();
      this.#ticks.delete(tick);
    });
    return {
      get left() {
        return left;
      },
      get used() {
        return used;
      },
      add: (s) => void (left += s),
      stop,
    };
  }

  line(label: LocalText, value: () => string): Unsubscribe {
    this.#alive();
    return this.things.add(this.tools.view.row(label, value));
  }

  guard(broken: () => boolean, reason: LocalText): Unsubscribe {
    return this.every(0, () => {
      if (broken()) this.end('failed', reason);
    });
  }

  every(seconds: number, run: (dt: number) => void): Unsubscribe {
    this.#alive();
    let since = 0;
    const tick = (dt: number): void => {
      since += dt;
      if (since < seconds) return;
      run(since);
      since = 0;
    };
    this.#ticks.add(tick);
    return this.things.add(() => this.#ticks.delete(tick));
  }

  pay(amount: number, reason: string): void {
    this.#alive();
    if (amount > 0) this.game.services.tryGet('economy')?.earn(Math.round(amount), reason);
  }

  ride(vehicle: Vehicle): Ride {
    const watch = new Ride(vehicle), { mass } = vehicle.def.physics;
    this.every(0, (dt) => watch.tick(dt));
    this.own(this.game.events.on('vehicle:crash', (c) => void (c.vehicle === vehicle && watch.hit(c.impulse / mass))));
    return watch;
  }

  ramp(at: MissionPlace, headingDeg: number, size: { length?: number; height?: number; width?: number } = {}): void {
    this.#alive();
    this.things.add(this.tools.view.ramp(this.point(at), (-headingDeg * Math.PI) / 180, { length: 9, height: 2.2, width: 4.5, ...size }));
  }

  record(value: number, opts: { lower?: boolean; medal?: Medal } = {}): boolean {
    return this.tools.records.offer(this.def.id, value, opts.lower ?? false, opts.medal ?? null);
  }
}

/** Turns a promise into something that can be asked every frame. */
export function watch<T>(work: Promise<T>): () => T | undefined {
  let value: T | undefined;
  void work.then((v) => (value = v));
  return () => value;
}
