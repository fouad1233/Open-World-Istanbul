import type { CharacterLook, GameContext, InteriorDef, InteriorService, LocalText, Vec3 } from '@contracts';
import '@contracts/ext/economy.ts';
import '@contracts/ext/player.ts';
import type { RoomGround } from '@contracts/ext/interiors.ts';
import '@contracts/ext/save.ts';
import { interiorIds, loadInterior } from './catalogue.ts';
import { Doors } from './doors/doors.ts';
import type { Doorstep } from './doors/doorstep.ts';
import { fitsBay, freeBay, readCars } from './garage/stored-cars.ts';
import { fade, removeFade } from './panels/fade.ts';
import { Atmosphere } from './room/atmosphere.ts';
import { Frame } from './room/frame.ts';
import { Room } from './room/room.ts';
import { underfoot } from './room/underfoot.ts';
import { calendarDay, newSave, readSaved, type Exit, type Saved } from './saved.ts';
import { Workshop } from './workshop.ts';

const HOTEL_NIGHT = 3500;
/** Metres from the room at which the player has clearly gone somewhere else: hospital, cheat, taxi. */
const ESCAPED = 90;

/** Rooms behind doors: goes in, comes out, and remembers what was left on the stove. */
export class Interiors implements InteriorService {
  readonly #ctx: GameContext;
  readonly #atmosphere: Atmosphere;
  readonly #workshop: Workshop;
  readonly #defs = new Map<string, InteriorDef>();
  readonly #off: Array<() => void> = [];
  #doors: Doors | null = null;
  #room: Room | null = null;
  #seed = 1;
  #exit: Exit | null = null;
  #saved: Saved = newSave();
  #busy = false;
  #distance: number | undefined;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    const { services } = ctx;
    this.#atmosphere = new Atmosphere(services.get('render'), services.tryGet('environment'), services.tryGet('audio'));
    this.#workshop = new Workshop(ctx);
  }

  async start(): Promise<void> {
    const { services, events, debug } = this.#ctx;
    await Promise.all(interiorIds().map(async (id) => {
      try {
        this.#defs.set(id, await loadInterior(id));
      } catch (error) {
        this.#ctx.log('interiors').error(`"${id}" is left out:`, error);
      }
    }));
    this.#doors = new Doors(this.#ctx, this.#defs, {
      detail: (def) => this.#price(def),
      approach: (def) => void this.#workshop.prepare(def, 1).catch(() => {}),
      enter: (def, step) => this.#knock(def, step),
    });
    const section = services.tryGet('save')?.section('interiors', { save: () => this.#save(), load: (data) => this.#load(data) });
    if (section) this.#off.push(section);
    this.#off.push(
      events.on('save:loaded', () => void this.#resume()),
      debug.value('interiors', 'room', () => this.#room?.id ?? 'outside'),
      debug.value('interiors', 'doors', () => this.#doors?.count ?? 0),
      debug.action('interiors', 'leave', () => void this.leave()),
      ...[...this.#defs.keys()].map((id) => debug.action('interiors', `enter ${id}`, () => void this.enter(id))),
    );
  }

  get current(): string | null {
    return this.#room?.id ?? null;
  }

  underfoot(x: number, y: number, z: number): RoomGround | null {
    if (!this.#room) return null;
    const at = this.#room.frame.toLocal([x, y, z]);
    return underfoot(this.#room.def, at[0], at[2]);
  }

  /** The open room, for tests and the developer panel. */
  get room(): Room | null {
    return this.#room;
  }

  /** Where one stands in front of the door of a room, for tests and the developer panel. */
  doorstep(id: string): Doorstep | null {
    return this.#doors?.stepOf(id) ?? null;
  }

  async enter(id: string, opts: { seed?: number; exitTo?: Vec3; exitYaw?: number } = {}): Promise<void> {
    if (this.#busy || !this.#roomForCar(id)) return;
    this.#busy = true;
    const { services, events } = this.#ctx, player = services.tryGet('player'), log = this.#ctx.log('interiors'), unlock = player?.lock('interior');
    // From room to room: the way out stays that of the first one.
    const before = this.#exit;
    try {
      await fade(this.#ctx, true, 0.35);
      const def = this.#defs.get(id) ?? (await loadInterior(id)), seed = opts.seed ?? 1;
      const exit = this.#exitFor(id, opts) ?? before ?? this.#here(), { data, painting } = await this.#workshop.prepare(def, seed);
      this.#shut();
      this.#exit = exit;
      const frame = new Frame(exit.position[0], exit.position[2], def.view?.headingDeg ?? 0), driving = Boolean(player?.vehicle && def.bays);
      const room = new Room(this.#ctx, {
        def, data, painting, frame, state: (this.#saved.rooms[id] ??= {}), now: () => this.#saved.clock, leave: () => this.leave(),
        dressed: (look) => this.#dressed(look),
      });
      this.#room = room;
      this.#seed = seed;
      if (player?.vehicle && !driving) player.exitVehicle();
      const inside = frame.toWorld(def.spawn.position), yaw = def.spawn.yaw + frame.yaw;
      if (!driving) await player?.teleport(inside, yaw);
      const camera = services.tryGet('camera');
      if (camera && !driving) {
        this.#distance ??= camera.distance;
        if (camera.distance !== undefined) camera.distance = 2.3;
      }
      this.#atmosphere.enter(frame.toWorld([0, 1.5, -def.size.z / 2]));
      room.update(0);
      room.lateUpdate();
      await services.get('render').precompile(room.root).catch((error: unknown) => log.warn(`${id}: precompile failed`, error));
      events.emit('interior:entered', { id });
    } catch (error) {
      log.error(`"${id}" could not be entered`, error);
      events.emit('ui:toast', { text: { tr: 'Kapı açılmıyor', en: 'The door is stuck' } });
      const exit = this.#exit ?? before;
      if (this.#room || player && player.position.y > 400) {
        this.#shut();
        if (exit) await player?.teleport(exit.position, exit.yaw);
      }
      this.#exit = null;
    } finally {
      unlock?.();
      this.#busy = false;
      await fade(this.#ctx, false, 0.55);
    }
  }

  async leave(): Promise<void> {
    if (this.#busy || !this.#room) return;
    this.#busy = true;
    const { services } = this.#ctx, player = services.tryGet('player'), unlock = player?.lock('interior'), exit = this.#exit!, { id } = this.#room;
    try {
      await fade(this.#ctx, true, 0.35);
      // Cars need more room than people.
      const out = player?.vehicle ? 5 : 0, [x, y, z] = exit.position, at: Vec3 = [x - Math.sin(exit.yaw) * out, y + 0.05, z - Math.cos(exit.yaw) * out];
      this.#shut();
      this.#exit = null;
      await player?.teleport(at, exit.yaw);
      services.tryGet('save')?.requestAutosave?.(`left ${id}`);
    } catch (error) {
      this.#ctx.log('interiors').error(`leaving "${id}" failed`, error);
    } finally {
      unlock?.();
      this.#busy = false;
      await fade(this.#ctx, false, 0.55);
    }
  }

  update(dt: number): void {
    this.#saved.clock += dt;
    const room = this.#room;
    if (!room) {
      this.#doors?.update(dt);
      return;
    }
    room.update(dt);
    const p = this.#ctx.services.tryGet('player')?.position, [x, y, z] = room.frame.position;
    if (p && !this.#busy && Math.hypot(p.x - x, p.y - y, p.z - z) > ESCAPED) {
      this.#shut();
      this.#exit = null;
    }
  }

  lateUpdate(): void {
    if (!this.#room) return;
    this.#room.lateUpdate();
    this.#atmosphere.update();
  }

  dispose(): void {
    this.#shut();
    this.#doors?.dispose();
    for (const off of this.#off) off();
    removeFade();
  }

  /* ---------------------------------------------------------------- the door */

  #mayEnter(def: InteriorDef): boolean {
    const { price } = def;
    if (!price || this.#saved.owned.includes(def.id)) return true;
    return price.night !== undefined && (this.#saved.paid[def.id] ?? -1) >= calendarDay(this.#ctx.services.tryGet('environment'));
  }

  #price(def: InteriorDef): LocalText | undefined {
    const ui = this.#ctx.services.tryGet('ui'), money = (n: number): string => ui?.money(n) ?? `${n} ₺`;
    if (this.#mayEnter(def)) return undefined;
    if (def.price?.buy !== undefined) return { tr: `Satılık: ${money(def.price.buy)}`, en: `For sale: ${money(def.price.buy)}` };
    return { tr: `Gecelik ${money(this.#night(def))}`, en: `${money(this.#night(def))} a night` };
  }

  #night(def: InteriorDef): number {
    return this.#ctx.services.tryGet('economy')?.price?.('service.hotel-night') ?? def.price?.night ?? HOTEL_NIGHT;
  }

  async #knock(def: InteriorDef, step: Doorstep): Promise<void> {
    const go = (): Promise<void> => this.enter(def.id, { exitTo: step.position, exitYaw: step.yaw });
    if (this.#mayEnter(def)) return go();
    const { services, events } = this.#ctx, economy = services.tryGet('economy'), buy = def.price?.buy, price = buy ?? this.#night(def), offer = this.#price(def)!;
    const answer = await services.tryGet('dialog')?.ask({
      speaker: def.name,
      text: buy !== undefined ? { tr: 'Tapusu temiz, anahtarı hazır. Alıyor musun?', en: 'Clean title deed, keys at hand. Will you take it?' } : { tr: 'Hoş geldiniz! Boş odamız var, manzaralı.', en: 'Welcome! We have a free room, with a view.' },
      options: [{ text: { tr: buy !== undefined ? `Satın al. ${offer.tr}` : `Odayı tut. ${offer.tr}`, en: buy !== undefined ? `Buy it. ${offer.en}` : `Take the room. ${offer.en}` }, disabled: Boolean(economy && economy.money < price) }, { text: { tr: 'Şimdilik kalsın', en: 'Not now' } }],
    });
    if (answer !== 0) return;
    if (economy && !economy.spend(price, buy !== undefined ? `home:${def.id}` : 'service.hotel-night')) return;
    if (buy !== undefined) {
      this.#saved.owned.push(def.id);
      events.emit('ui:toast', { text: { tr: `${def.name.tr} artık senin. Hayırlı olsun!`, en: `${def.name.en} is yours. Congratulations!` } });
      services.tryGet('save')?.requestAutosave?.(`bought ${def.id}`);
    } else this.#saved.paid[def.id] = calendarDay(services.tryGet('environment')) + 1;
    return go();
  }

  /** A driver stays outside a garage that is full or too small; everywhere else he gets out first. */
  #roomForCar(id: string): boolean {
    const { services, events } = this.#ctx, car = services.tryGet('player')?.vehicle, bays = this.#defs.get(id)?.bays;
    if (!car || !bays) return true;
    const full = freeBay(readCars(this.#saved.rooms[id]?.cars, bays.length).map((c) => c.bay), bays.length) < 0;
    if (!full && fitsBay(car.def)) return true;
    events.emit('ui:toast', { text: full ? { tr: 'Garaj dolu, önce bir araç çıkar', en: 'The garage is full, take a car out first' } : { tr: 'Bu buraya sığmaz', en: 'This will not fit in here' } });
    return false;
  }

  #exitFor(id: string, opts: { exitTo?: Vec3; exitYaw?: number }): Exit | null {
    if (opts.exitTo) return { position: opts.exitTo, yaw: opts.exitYaw ?? 0 };
    return this.#doors?.stepOf(id) ?? null;
  }

  #here(): Exit {
    const { services } = this.#ctx, player = services.tryGet('player'), { x, y, z } = player?.position ?? services.get('render').camera.position;
    return { position: [x, y, z], yaw: player?.yaw ?? 0 };
  }

  /** Takes the room away; the player is somebody else's business. */
  #shut(): void {
    const room = this.#room;
    if (!room) return;
    this.#room = null;
    room.dispose();
    this.#atmosphere.leave();
    const camera = this.#ctx.services.tryGet('camera');
    if (camera && this.#distance !== undefined) camera.distance = this.#distance;
    this.#distance = undefined;
    this.#ctx.events.emit('interior:left', { id: room.id });
  }

  /* ---------------------------------------------------------------- the save */

  #save(): Saved {
    // An oven that is on when the game is closed goes on from this moment.
    if (this.#room) this.#room.home.leftAt = this.#saved.clock;
    const copy = structuredClone({ ...this.#saved, inside: this.#room && this.#exit ? { id: this.#room.id, seed: this.#seed, exit: this.#exit } : null });
    if (this.#room) this.#room.home.leftAt = -1;
    return copy;
  }

  #load(data: unknown): void {
    this.#shut();
    this.#exit = null;
    this.#saved = readSaved(data);
  }

  async #resume(): Promise<void> {
    const { look, inside } = this.#saved;
    if (look) this.#ctx.services.tryGet('player')?.character.setLook(look);
    if (!inside) return;
    this.#saved.inside = null;
    await this.enter(inside.id, { seed: inside.seed, exitTo: inside.exit.position, exitYaw: inside.exit.yaw });
  }

  #dressed(look: CharacterLook): void {
    this.#saved.look = look;
    this.#ctx.services.tryGet('save')?.requestAutosave?.('clothes');
  }
}
