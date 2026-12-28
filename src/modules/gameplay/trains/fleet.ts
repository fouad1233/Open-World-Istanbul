import type { EntityRef, GameContext, LocalText, PhysicsService, Point3, RailLineDef, Vehicle, VehicleController, VehicleService } from '@contracts';
import type { TransitArrival, TransitProvider, TransitStop } from '@contracts/ext/transit.ts';
import type { TransitPassage, Traveller } from '@contracts/ext/boarding.ts';
import { project } from './line/circuit.ts';
import { Lights, onTheTrack } from './line/hazards.ts';
import { Line } from './line/line.ts';
import { Run } from './line/run.ts';
import { Cab } from './ride/driving.ts';
import { Gates } from './ride/gates.ts';
import { near2, platformsOf, stopsOf, type Platform } from './scenery/stations.ts';
import type { Below } from './scenery/surroundings.ts';
import type { Deck } from './vehicle/deck.ts';
import { Train } from './vehicle/train.ts';

/** Metres at which a run becomes a vehicle, above and under the ground; it goes away a little later. */
const APPEAR = 420, APPEAR_BELOW = 230, STAY = 1.2;
/** Metres at which the player can walk into a car. */
const SOLID = 75;
/** Vehicles at the same time. */
const MOST = 9;
/** Lines without a train in sight move twice a second. */
const LAZY = 30;
/** Seconds a tram waits for a car on the rails before it pushes past; for the player it waits for ever. */
const PATIENCE = 25;
/** Seconds the old tram waits at its terminus for somebody who comes there, and until it leaves once the player is in. */
const WELCOME = 120, OFF_WE_GO = 14;
/** Metres from which nothing the player has just left goes away. */
const LEFT = 80;

interface Hold { /** Circuit metre where the nose must stop, NaN = nothing ahead. */ at: number; hard: boolean; since: number; ignore: number }

/** All lines of the city with their trains: numbers far away, vehicles near the player. */
export class Fleet implements TransitProvider {
  readonly lines: readonly Line[];
  readonly platforms: readonly Platform[];
  readonly stops: readonly TransitStop[];
  readonly trains = new Map<Run, Train>();
  cab: Cab | null = null;
  /** Set by the journey: only there trains run in the dark. */
  below: Below | null = null;
  /** The train that carries the player never disappears. */
  aboard: Train | null = null;
  readonly gates: Gates;
  /** The train the player got off last. */
  #last: Train | null = null;
  /** The old tram that waits for the player at a terminus. */
  #waits: { run: Run; until: number } | null = null;
  readonly #welcomed = new Set<Platform>();
  readonly #ctx: GameContext;
  readonly #vehicles: VehicleService;
  readonly #physics: PhysicsService;
  readonly #platformsOf = new Map<Line, Platform[]>();
  readonly #lights = new Map<Line, Lights>();
  readonly #holds = new Map<Run, Hold>();
  readonly #asked = new Set<Run>();
  readonly #p: Point3 & { yaw: number; pitch: number } = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  #tick = 0;
  #disposed = false;

  constructor(ctx: GameContext, defs: readonly RailLineDef[]) {
    this.#ctx = ctx;
    this.gates = new Gates(ctx, this);
    const rails = ctx.services.get('rails'), print = ctx.log('trains');
    this.#vehicles = ctx.services.get('vehicles');
    this.#physics = ctx.services.get('physics');
    const lines: Line[] = [];
    for (const def of defs) {
      const info = rails.lines.get(def.id), car = this.#vehicles.catalogue.get(def.vehicle);
      if (!info || !car || info.stations.length < 2) {
        print.warn(`line ${def.id} does not run: ${info ? `no vehicle "${def.vehicle}"` : 'no tracks'}`);
        continue;
      }
      lines.push(new Line(rails, info, def, car.dimensions));
    }
    this.lines = lines;
    for (const l of lines) this.#platformsOf.set(l, platformsOf(l));
    this.platforms = [...this.#platformsOf.values()].flat();
    this.stops = stopsOf(this.platforms);
  }

  /* ---------------------------------------------------------------- the common transit service */

  arrivals(stop: string, count = 4): readonly TransitArrival[] {
    const p = this.platforms.find((x) => x.id === stop);
    if (!p) return [];
    const twins = this.#platformsOf.get(p.line)!.filter((x) => x.name === p.name);
    return twins.flatMap((x) => p.line.arrivals(x.stop, count).map(({ run, in: seconds }): TransitArrival => {
      const to = p.line.destination(p.line.circuit.stops[x.stop]!.terminal ? (x.leg + 1) % p.line.circuit.legs.length : x.leg);
      return { line: p.line.id, destination: { tr: to, en: to }, in: seconds, vehicle: this.trains.get(run)?.vehicle ?? null };
    })).sort((a, b) => a.in - b.in).slice(0, count);
  }

  carrying(who: EntityRef): Vehicle | null {
    return who.kind === 'player' ? (this.aboard?.vehicle ?? null) : null;
  }

  passage(who: Traveller): TransitPassage | null {
    return this.gates.passage(who);
  }

  /** Somebody is on the way through a door: the train stands still and opens. True when one fits through. */
  hold(t: Train): boolean {
    t.held = this.#ctx.time.elapsed + 0.5;
    return t.doors > 0.6;
  }

  /** The player got in at a terminus: off we go. The whole line moves its clock, so this is only done when nobody sees the others. */
  depart(t: Train): void {
    const { run, line } = t, wait = run.leavesIn - OFF_WE_GO;
    this.#waits = null;
    if (wait <= 0 || !line.circuit.stops[run.stop]?.terminal || [...this.trains.values()].some((o) => o.line === line && o !== t)) return;
    for (const r of line.runs) r.skip(wait);
  }

  trainOf(vehicle: Vehicle): Train | null {
    for (const t of this.trains.values()) if (t.vehicle === vehicle) return t;
    return null;
  }

  deckOf(e: EntityRef | null | undefined): { train: Train; deck: Deck } | null {
    if (!e?.tags.has('deck')) return null;
    for (const train of this.trains.values()) for (const deck of train.decks) if (deck === e) return { train, deck };
    return null;
  }

  platformAt(run: Run, line: Line): Platform | null {
    return run.stop < 0 ? null : this.#platformsOf.get(line)![run.stop]!;
  }

  destination(t: Train): LocalText {
    // Standing at the end of the line it already belongs to the way back.
    const { stops, legs } = t.line.circuit, to = t.line.destination(stops[t.run.stop]?.terminal ? (t.run.leg + 1) % legs.length : t.run.leg);
    return { tr: to, en: to };
  }

  /* ---------------------------------------------------------------- every step */

  fixedUpdate(dt: number): void {
    const tick = this.#tick++;
    this.cab?.step(dt);
    for (const [i, line] of this.lines.entries()) {
      const near = [...this.trains.values()].some((t) => t.line === line);
      // What held a train up a moment ago is asked again; one that nobody sees is never held.
      for (const r of line.runs) r.free = Infinity;
      if (!near) {
        if (tick % LAZY === i % LAZY) line.step(dt * LAZY);
        continue;
      }
      for (const t of this.trains.values()) {
        if (t.line !== line || t.run.manual) continue;
        if ((tick + t.run.number) % 6 === 0) this.#look(t, dt * 6);
        const h = this.#holds.get(t.run), { circuit } = line;
        t.run.hard = h?.hard ?? false;
        t.run.free = h && !Number.isNaN(h.at) ? Math.max(0, signed(circuit.wrap(h.at - t.nose), circuit.length)) : Infinity;
        // Nobody leaves with open doors, without the one who is getting in, or before the guest of honour.
        const stays = t.run.stop >= 0 && ((t.doors > 0.02 && t.run.leavesIn < 1) || (this.#waits?.run === t.run && this.#waits.until > this.#ctx.time.elapsed));
        if (stays || t.held > this.#ctx.time.elapsed) t.run.free = 0;
      }
      line.step(dt);
    }
    for (const t of this.trains.values()) {
      if (!t.run.manual) this.#serve(t);
      else if (t.sense < 0) t.turnRound();
      t.step(dt);
    }
  }

  /** Doors open at the platform and close with a chime. */
  #serve(t: Train): void {
    const { run, line } = t, i = run.stop, stands = i >= 0 && run.t - line.table.times[i]!.arrives > 0.7;
    const want = stands && (run.leavesIn > 3.2 || t.held > this.#ctx.time.elapsed);
    if (want === t.doorsWanted) {
      // While it stands at the terminal the driver changes ends.
      if (stands && t.sense < 0 && this.aboard !== t && run.leavesIn > 5) t.turnRound();
      return;
    }
    if (want) t.doorSide = this.#platformsOf.get(line)![i]!.side;
    t.doorsWanted = want;
    // The driver of a tram rings before he starts.
    if (!want && t.line.info.kind.endsWith('tram')) t.ring = this.#ctx.time.elapsed + 0.9;
    const p = this.#ctx.services.tryGet('player');
    if (line.info.kind === 'nostalgic-tram' || !p || near2(p.position, t.vehicle.position.x, t.vehicle.position.z) > 90 ** 2) return;
    this.#ctx.services.tryGet('audio')?.play(want ? 'vehicle.bus-door' : 'rail.door-chime', { position: t.vehicle.position });
  }

  /** What is ahead: lights for trams, and people or cars on the rails. */
  #look(t: Train, dt: number): void {
    const { run, line } = t, { services, time } = this.#ctx, entities = services.tryGet('entities'), roads = services.tryGet('roads'), { kind } = line.info, street = kind === 'tram' || kind === 'nostalgic-tram';
    let h = this.#holds.get(run);
    if (!h) this.#holds.set(run, (h = { at: Number.NaN, hard: false, since: 0, ignore: 0 }));
    h.at = Number.NaN;
    h.hard = false;
    const nose = t.nose, reach = Math.min(110, (run.v * run.v) / 1.8 + 14), stop = run.v * run.v / (2 * 1.25);
    if (street && roads) {
      const light = this.lights(line)?.next(nose, reach);
      if (light?.red && light.distance > stop - 1) h.at = nose + light.distance + 2;
    }
    let bell = false;
    if (entities && kind !== 'cable-car' && kind !== 'funicular' && time.elapsed > h.ignore) {
      const player = services.tryGet('player'), found = onTheTrack(line, run.leg, nose, reach, t.vehicle.def.dimensions.width, entities, (e) => e.tags.has('deck') || (e as Vehicle).def?.kind === 'rail' || (e === player && (this.aboard !== null || player.mode === 'vehicle')));
      if (found) {
        const mine = found.who === player || (found.who.kind === 'vehicle' && (found.who as Vehicle).occupants?.size > 0 && player?.vehicle === found.who);
        h.at = Math.min(Number.isNaN(h.at) ? Infinity : h.at, nose + found.distance);
        h.hard = found.distance < stop + 3;
        bell = true;
        if (run.v < 0.3) h.since += dt;
        if (h.since > PATIENCE && !mine) h.ignore = time.elapsed + 12;
      } else h.since = 0;
    }
    // A bell for trams, a horn for trains: short, again and again.
    t.vehicle.controls.horn = t.ring > time.elapsed || (bell && Math.floor(time.elapsed * 1.6) % 2 === 0);
  }

  lights(line: Line): Lights | null {
    const roads = this.#ctx.services.tryGet('roads'), street = line.info.kind === 'tram' || line.info.kind === 'nostalgic-tram';
    if (!roads || !street) return null;
    let l = this.#lights.get(line);
    if (!l) this.#lights.set(line, (l = new Lights(line, roads)));
    return l;
  }

  /* ---------------------------------------------------------------- near the player */

  /** A few times per second: trains come and go. */
  gather(at: Readonly<Point3>): void {
    this.#welcome(at);
    if (this.aboard) this.#last = this.aboard;
    const { below } = this, p = this.#p, wanted: Array<{ line: Line; run: Run; d: number }> = [];
    for (const line of this.lines) for (const run of line.runs) {
      if (run.away && !this.trains.has(run)) continue;
      const { circuit } = line, u = run.along;
      circuit.at(u, run.leg, p);
      const d = Math.sqrt(near2(at, p.x, p.z)), mine = this.trains.get(run), far = d > (below ? APPEAR_BELOW : APPEAR) * (mine ? STAY : 1) + circuit.half;
      if (far) continue;
      const dark = circuit.inTunnel(circuit.wrap(u - circuit.half)) && circuit.inTunnel(circuit.wrap(u + circuit.half));
      if (below ? below.line !== line : dark) continue;
      if (Math.abs(p.y - at.y) > 60 && line.info.kind !== 'cable-car' && !below) continue;
      wanted.push({ line, run, d });
    }
    wanted.sort((a, b) => a.d - b.d);
    const keep = new Set(wanted.slice(0, MOST).map((w) => w.run));
    for (const [run, t] of this.trains) {
      if (t.guest) {
        if (!t.vehicle.driver) this.#release(run, t);
      } else if (!keep.has(run) && t !== this.aboard && t !== this.cab?.train && !(t === this.#last && near2(at, t.vehicle.position.x, t.vehicle.position.z) < LEFT ** 2)) this.#drop(run, t);
    }
    for (const { line, run } of wanted.slice(0, MOST)) if (!this.trains.has(run) && !this.#asked.has(run)) void this.#spawn(line, run);
    for (const t of this.trains.values()) {
      const { position: v, def } = t.vehicle, near = near2(at, v.x, v.z) < (SOLID + def.dimensions.length / 2) ** 2;
      if (near || t === this.aboard || near2(at, v.x, v.z) > (SOLID * 1.4 + def.dimensions.length / 2) ** 2) if (t.solid(this.#physics, near || t === this.aboard)) this.onDecks?.(t);
    }
  }
  /** The old tram stands at its terminus when the player comes there: its line sets its clock while nobody sees any of its trams. */
  #welcome(at: Readonly<Point3>): void {
    for (const p of this.platforms) {
      const { line, stop } = p;
      if (line.info.kind !== 'nostalgic-tram' || line.circuit.loop || !line.circuit.stops[stop]!.terminal) continue;
      const near = near2(at, p.position[0], p.position[2]) < APPEAR ** 2;
      if (!near && this.#welcomed.delete(p)) this.#waits = null;
      if (!near || this.#welcomed.has(p)) continue;
      this.#welcomed.add(p);
      if ([...this.trains.values()].some((t) => t.line === line)) continue;
      const { run, in: seconds } = line.arrivals(stop, 1)[0]!;
      if (seconds > 0) for (const r of line.runs) r.skip(seconds + 1.5);
      this.#waits = { run, until: this.#ctx.time.elapsed + WELCOME };
    }
  }

  /** A train that somebody brought here belongs to them: it stays where it was left. */
  #release(run: Run, t: Train): void {
    this.trains.delete(run);
    this.#holds.delete(run);
    t.solid(this.#physics, false);
    this.onDecks?.(t);
    t.dispose();
    t.hull(true);
    t.vehicle.mode = 'parked';
  }

  /** Decks of a train appeared or are gone. */
  onDecks: ((t: Train) => void) | null = null;

  async #spawn(line: Line, run: Run): Promise<void> {
    this.#asked.add(run);
    try {
      // Every line has one colour, only the old trams of Moda are a mixed lot.
      const p = line.circuit.at(run.along, run.leg, this.#p), vehicle = await this.#vehicles.spawn(line.def.vehicle, { position: [p.x, p.y, p.z], yaw: p.yaw, mode: 'kinematic', color: line.id === 't3' ? undefined : this.#ctx.services.get('vehicles').catalogue.get(line.def.vehicle)?.colors[0], tags: ['mission', 'transit'] });
      if (this.#disposed || run.manual) return void this.#vehicles.despawn(vehicle);
      const t = new Train(line, run, vehicle, this.#ctx.time);
      this.trains.set(run, t);
    } catch (error) {
      this.#ctx.log('trains').warn(`${line.id}:`, error);
    } finally {
      // One that failed is not asked for again and again.
      setTimeout(() => this.#asked.delete(run), this.trains.has(run) ? 0 : 20_000);
    }
  }

  #drop(run: Run, t: Train): void {
    if (t === this.#last) this.#last = null;
    this.trains.delete(run);
    this.#holds.delete(run);
    t.solid(this.#physics, false);
    this.onDecks?.(t);
    t.dispose();
    this.#vehicles.despawn(t.vehicle);
  }

  /** Brings the next train to the nearest platform; `early` = seconds before it stands there. For the F3 panel and for pictures. */
  hurry(at: Readonly<Point3>, early = 0, only?: string): string {
    const p = this.platforms.filter((q) => !only || q.line.id === only).sort((a, b) => near2(at, a.position[0], a.position[2]) - near2(at, b.position[0], b.position[2]))[0];
    if (!p) return 'no platform';
    for (const [run, t] of this.trains) if (t.line === p.line && t !== this.aboard) this.#drop(run, t);
    const wait = p.line.arrivals(p.stop, 9).find((a) => a.in > early)?.in ?? 0;
    for (const r of p.line.runs) r.skip(wait - early + 1.5);
    this.gather(at);
    return `${p.line.id} ${p.name}`;
  }

  draw(): void {
    for (const t of this.trains.values()) t.draw();
  }

  /* ---------------------------------------------------------------- the player drives */

  /** For the `vehicles` module: somebody took the controls. A train that belongs to no line looks for the nearest rails. */
  control(vehicle: Vehicle): VehicleController {
    // Only with somebody in the cab: a train that is merely touched stays what it is.
    const find = (): void => {
      if (vehicle.driver && !vehicle.tags.has('transit') && !this.trainOf(vehicle)) this.#adopt(vehicle);
    }, train = (): Train | null => this.trainOf(vehicle);
    find();
    const { RigidBodyType } = this.#physics.rapier;
    let set = false;
    return {
      fixedUpdate: () => {
        // On rails nothing pushes a train: its body stays led, also while physics asks for its place.
        if (!set && vehicle.mode === 'dynamic') vehicle.body.setBodyType(RigidBodyType.KinematicPositionBased, true), (set = true);
      },
      get speed() { const t = train(); return t ? t.run.v * t.sense : 0; },
      get rpm() { return 700 + 1200 * Math.min(1, (train()?.run.v ?? 0) / 20); },
      get gear() { return 1; },
      get load() { return Math.abs(vehicle.controls.throttle) * 0.8 + 0.1; },
      get braking() { return vehicle.controls.brake > 0.05; },
      reset: () => { set = false; find(); },
      dispose() {},
    };
  }

  #adopt(vehicle: Vehicle): void {
    const rails = this.#ctx.services.get('rails'), { x, z } = vehicle.position;
    let best: { line: Line; leg: number; s: number } | null = null, least = 150;
    for (const line of this.lines) for (const [leg, l] of line.circuit.legs.entries()) {
      const near = line.circuit.stops.some((s) => { const p = line.circuit.at(s.u, s.leg, this.#p); return near2(p, x, z) < 2500 ** 2; });
      if (!near) continue;
      const hit = project(rails, rails.ways.get(l.way)!, x, z);
      if (hit.distance < least) [best, least] = [{ line, leg, s: hit.s }, hit.distance];
    }
    if (!best) {
      this.#ctx.events.emit('ui:toast', { text: { tr: 'Raysız tren gitmez. Bir hat bulmak lazım.', en: 'A train without rails goes nowhere. It needs a track.' } });
      return;
    }
    const l = best.line.circuit.legs[best.leg]!, run = new Run(best.line.table, 0, best.line.table.time(best.line.circuit.wrap(l.u0 + best.s - l.s0)));
    run.v = 0;
    run.manual = true;
    const t = new Train(best.line, run, vehicle, this.#ctx.time);
    t.guest = true;
    this.trains.set(run, t);
  }

  take(vehicle: Vehicle): void {
    const t = this.trainOf(vehicle);
    if (!t) return;
    this.aboard = t;
    this.cab = new Cab(this.#ctx, t, this.#platformsOf.get(t.line)!, this.lights(t.line));
  }

  give(vehicle: Vehicle): void {
    if (this.cab?.train.vehicle !== vehicle) return;
    this.cab.end();
    this.cab = null;
    if (vehicle.mode === 'dynamic') vehicle.mode = 'kinematic';
  }

  /** What the player's train meets on the rails becomes a thing that can be pushed. */
  shove(): void {
    const t = this.cab?.train, { services } = this.#ctx, entities = services.tryGet('entities');
    if (!t || !entities || t.run.v < 1) return;
    const hit = onTheTrack(t.line, t.run.leg, t.nose, 2 + t.run.v * 0.12, t.vehicle.def.dimensions.width, entities, (e) => e.kind !== 'vehicle' || e.tags.has('deck') || (e as Vehicle).def.kind === 'rail');
    if (!hit) return;
    const v = hit.who as Vehicle;
    if (v.mode !== 'dynamic') {
      v.mode = 'dynamic';
      if (t.run.v > 5) services.tryGet('wanted')?.crime('reckless', v.position, v);
    }
    t.run.v = Math.max(0, t.run.v - 0.4);
  }

  dispose(): void {
    this.#disposed = true;
    for (const [run, t] of this.trains) this.#drop(run, t);
  }
}

const signed = (d: number, length: number): number => (d > length / 2 ? d - length : d);
