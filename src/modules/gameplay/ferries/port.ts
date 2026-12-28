import type { EntityRef, GameContext, LocalText, Point3, Vehicle } from '@contracts';
import type { TransitArrival, TransitProvider, TransitStop } from '@contracts/ext/transit.ts';
import type { RouteFile } from './sea/course.ts';
import { Harbour, type Sailor } from './sea/harbour.ts';
import { EVERY, type Mover } from './sea/traffic.ts';
import type { TransitPassage, Traveller } from '@contracts/ext/boarding.ts';
import { gangwayOf } from './vessel/gangway.ts';
import { land, roomAboard, type Landing } from './vessel/landing.ts';
import { Vessel } from './vessel/vessel.ts';

/** Metres at which a ship appears: ferries, and the big ones that are seen from far. */
const APPEAR = 2600, APPEAR_BIG = 4200, STAY = 1.15;
/** Ships at the same time. */
const MOST = 14;
/** Metres from which gangway and ropes are worth the work. */
const LANDING = 260;
/** Seconds before departure: horn, and the gangway comes in. */
const HORN = 9, CAST_OFF = 2.5;
/** A stolen ferry is replaced when the thief is this far away, or after so many seconds. */
const REPLACED = 1500, REPLACED_AFTER = 600;

/** All ferries as numbers, those near the player as ships, and what lies between a ship and the quay. */
export class Port implements TransitProvider {
  readonly harbour: Harbour;
  readonly stops: readonly TransitStop[];
  readonly vessels = new Map<Sailor, Vessel>();
  aboard: Vessel | null = null;
  onArrive: ((ship: Vessel) => void) | null = null;
  onGone: ((ship: Vessel) => void) | null = null;
  readonly #ctx: GameContext;
  readonly #names: Record<string, string>;
  readonly #asked = new Set<Sailor>();
  readonly #landings = new Map<Vessel, Landing>();
  readonly #blown = new Set<Vessel>();
  readonly #stolen: Array<{ sailor: Sailor; vehicle: Vehicle; since: number }> = [];
  #disposed = false;

  constructor(ctx: GameContext, file: RouteFile) {
    this.#ctx = ctx;
    this.#names = file.piers;
    this.harbour = new Harbour(file);
    const seen = new Set<string>();
    this.stops = this.harbour.lines.flatMap((l) => l.data.berths.map((b): TransitStop => ({ id: `${l.id}:${b.pier}`, name: { tr: `${this.pier(b.pier)} İskelesi`, en: `${this.pier(b.pier)} pier` }, kind: 'ferry', line: l.id, position: [b.x + Math.cos(b.yaw) * b.side * (l.size.b / 2 + 4), 1.2, b.z - Math.sin(b.yaw) * b.side * (l.size.b / 2 + 4)] }))).filter((s) => !seen.has(s.id) && seen.add(s.id));
  }

  pier(id: string): string {
    return this.#names[id] ?? id;
  }

  arrivals(stop: string, count = 4): readonly TransitArrival[] {
    const [line, pier] = stop.split(':'), l = this.harbour.lines.find((x) => x.id === line);
    if (!l || !pier) return [];
    return l.arrivals(pier).slice(0, count).map((a): TransitArrival => ({ line: l.id, destination: { tr: this.pier(a.to), en: this.pier(a.to) }, in: a.in, vehicle: this.#vesselOf(a.ship)?.vehicle ?? null }));
  }
  #vesselOf(voyage: Sailor['voyage']): Vessel | null {
    for (const [s, v] of this.vessels) if (s.voyage === voyage) return v;
    return null;
  }

  passage(who: Traveller): TransitPassage | null {
    return gangwayOf(this, who);
  }
  /** The way between ship and quay, while there is one. */
  gangway(v: Vessel): Landing | null {
    return this.#landings.get(v) ?? null;
  }
  /** Where one stands once aboard, in the frame of the ship. */
  room(v: Vessel): Landing['inner'] {
    return roomAboard(this.#ctx, v, this.#landings.get(v)!);
  }
  /** Where a ship goes, as a line under the prompt or as the reason why nobody gets off now. */
  bound(v: Vessel, whole = false): LocalText {
    const { line, voyage } = v.sailor, next = line ? this.pier(line.berthOf((voyage.leg + 1) % line.data.berths.length).pier) : '';
    return whole ? { tr: `Vapur yolda. ${next} İskelesi’nde inersin.`, en: `The ferry is under way. Get off at ${next} pier.` } : { tr: `${next} yönü`, en: `towards ${next}` };
  }

  carrying(who: EntityRef): Vehicle | null {
    return who.kind === 'player' ? (this.aboard?.vehicle ?? null) : null;
  }
  vesselUnder(e: EntityRef | null | undefined): Vessel | null {
    if (e) for (const v of this.vessels.values()) if (v.platform === e || v === (e as unknown)) return v;
    return null;
  }

  fixedUpdate(dt: number): void {
    const player = this.#ctx.services.tryGet('player'), boat = player?.vehicle?.def.kind === 'boat' ? player.vehicle : null;
    this.harbour.guest = boat ? guest(boat) : null;
    this.harbour.step(dt);
    for (const [s, v] of this.vessels) {
      v.step(dt);
      this.#berth(s, v);
    }
  }

  #berth({ voyage, line }: Sailor, v: Vessel): void {
    if (!line || voyage.taken) return;
    const lies = voyage.wait > CAST_OFF, has = this.#landings.get(v);
    if (voyage.wait > 0 && voyage.wait < HORN && !this.#blown.has(v)) {
      this.#blown.add(v);
      v.blow(line.data.ship === 'vapur' || line.data.ship === 'car-ferry' ? 2.2 : 0.9);
    } else if (voyage.wait === 0) this.#blown.delete(v);
    if (!lies && has) {
      has.undo();
      this.#landings.delete(v);
    }
    if (lies && !has && this.#eye && Math.hypot(v.position.x - this.#eye.x, v.position.z - this.#eye.z) < LANDING) {
      const world = this.#ctx.services.tryGet('world');
      if (world && !world.isReady(v.position.x, v.position.z, 20)) return;
      this.#landings.set(v, land(this.#ctx, v));
    }
  }
  #eye: Readonly<Point3> | null = null;

  /** A few times per second. */
  gather(at: Readonly<Point3>): void {
    this.#eye = at;
    const wanted: Array<{ s: Sailor; d: number }> = [];
    for (const s of this.harbour.sailors) {
      if (s.voyage.taken) continue;
      const d = Math.hypot(s.at.x - at.x, s.at.z - at.z), reach = (s.kind && s.length > 60 ? APPEAR_BIG : APPEAR) * Math.min(1, 0.45 + s.length / 90);
      if (d < reach * (this.vessels.has(s) ? STAY : 1)) wanted.push({ s, d: d - (s.kind ? 900 : 0) });
    }
    wanted.sort((a, b) => a.d - b.d);
    const keep = new Set(wanted.slice(0, MOST).map((w) => w.s));
    for (const [s, v] of this.vessels) if (!keep.has(s) && v !== this.aboard && !s.voyage.taken) this.#drop(s, v);
    let asked = this.#asked.size;
    for (const { s } of wanted.slice(0, MOST)) if (!this.vessels.has(s) && !this.#asked.has(s) && asked++ < 4) void this.#launch(s);
    this.#replace(at);
  }

  async #launch(s: Sailor): Promise<void> {
    this.#asked.add(s);
    try {
      const v = await Vessel.create(this.#ctx, s);
      if (this.#disposed) return v.dispose();
      this.vessels.set(s, v);
      this.onArrive?.(v);
      this.#asked.delete(s);
    } catch (error) {
      this.#ctx.log('ferries').warn(`${s.voyage.name}:`, error);
      setTimeout(() => this.#asked.delete(s), 30_000);
    }
  }

  #drop(s: Sailor, v: Vessel): void {
    this.#landings.get(v)?.undo();
    this.#landings.delete(v);
    this.vessels.delete(s);
    this.onGone?.(v);
    v.dispose();
  }

  /* ---------------------------------------------------------------- the player at the wheel */

  take(vehicle: Vehicle): void {
    for (const [sailor, v] of this.vessels) {
      if (v.vehicle !== vehicle || sailor.voyage.taken) continue;
      sailor.voyage.taken = true;
      this.#landings.get(v)?.undo();
      this.#landings.delete(v);
      this.#stolen.push({ sailor, vehicle, since: this.#ctx.time.elapsed });
      this.#ctx.events.emit('ui:subtitle', { speaker: 'Kaptan', text: { tr: 'Evladım, o dümen oyuncak değil… Bari iskeleye çarpma!', en: 'Son, that wheel is no toy… At least do not hit the pier!' }, seconds: 5 });
      this.#ctx.services.tryGet('wanted')?.crime('theft', vehicle.position, vehicle);
    }
  }

  /** The line gets another ship; the stolen one stays in the world as a boat that somebody left there. */
  #replace(at: Readonly<Point3>): void {
    const { time } = this.#ctx, player = this.#ctx.services.tryGet('player');
    for (let i = this.#stolen.length - 1; i >= 0; i--) {
      const { sailor, vehicle, since } = this.#stolen[i]!, v = this.vessels.get(sailor), away = Math.hypot(vehicle.position.x - at.x, vehicle.position.z - at.z);
      if (player?.vehicle === vehicle || v === this.aboard || (away < REPLACED && time.elapsed - since < REPLACED_AFTER)) continue;
      this.#stolen.splice(i, 1);
      sailor.voyage.taken = false;
      if (v) this.#drop(sailor, v);
    }
  }

  draw(eye: Readonly<Point3>): void {
    for (const v of this.vessels.values()) v.draw(eye);
  }

  dispose(): void {
    this.#disposed = true;
    for (const [s, v] of this.vessels) this.#drop(s, v);
  }
}

/** The player's boat for the rules of the road: everybody gives way to it and expects it to go straight on. */
function guest(v: Vehicle): Mover {
  const at = { x: v.position.x, z: v.position.z, yaw: v.yaw }, velocity = { x: v.velocity.x, z: v.velocity.z };
  return {
    at, velocity, length: v.def.dimensions.length + 14, beam: v.def.dimensions.width + 10, rank: 1e6, state: 'sea', ease: 1, swerve: 0, steer() {},
    predict: (_ease, _swerve, out) => out.forEach((p, i) => Object.assign(p, { x: at.x + velocity.x * EVERY * (i + 1), z: at.z + velocity.z * EVERY * (i + 1), yaw: at.yaw })),
  };
}
