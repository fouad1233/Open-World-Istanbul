import type { CharacterHandle, EntityRef, GameContext, InputService, PlayerMode, Vec3, Vehicle } from '@contracts';
import { angleDelta } from '@core';
import { Boarding, distanceTo, wayOut, doorOf, type Boarder } from './boarding.ts';
import { Driving } from './driving.ts';
import type { Intent } from './intent.ts';
import type { Presence } from './look/presence.ts';
import type { Walker } from './body/walker.ts';

/** Metres from the bodywork. */
const BOARD_WITHIN = 5.5;
/** Faster than this nobody opens the door, one jumps. */
const BAIL_SPEED = 6;

/** What the rider needs from the person it moves. */
export interface Person extends Boarder, EntityRef {
  readonly alive: boolean;
  readonly mode: PlayerMode;
  readonly character: CharacterHandle;
  yaw: number;
  setMode(mode: PlayerMode): void;
  endActivity(): void;
  knock(velocity: Vec3): void;
}

/** Everything between the pavement and the seat: which vehicle, which door, getting in, driving, getting out. */
export class Rider {
  vehicle: Vehicle | null = null;
  boarding: Boarding | null = null;
  readonly #ctx: GameContext;
  readonly #input: InputService;
  readonly #me: Person;
  readonly #walker: Walker;
  readonly #presence: Presence;
  readonly #intent: Intent;
  #driving: Driving | null = null;
  #exit: { way: ReturnType<typeof wayOut>; time: number; close: () => void } | null = null;

  constructor(ctx: GameContext, input: InputService, me: Person, walker: Walker, presence: Presence, intent: Intent) {
    this.#ctx = ctx;
    this.#input = input;
    this.#me = me;
    this.#walker = walker;
    this.#presence = presence;
    this.#intent = intent;
  }

  /** On the way out of the door. */
  get leaving(): boolean {
    return this.#exit !== null;
  }

  /** The hands on the door or the legs already inside: no other animation. */
  get atDoor(): boolean {
    return this.#exit !== null || (this.boarding !== null && this.boarding.phase !== 'walk');
  }

  /** Forgets a door that was not reached. */
  cancel(): void {
    if (this.atDoor) this.#walker.probe.body.setEnabled(true);
    this.boarding?.close();
    this.boarding = null;
    this.#exit?.close();
    this.#exit = null;
  }

  boardNearest(): void {
    const vehicles = this.#ctx.services.tryGet('vehicles');
    if (!vehicles) return;
    const { x, y, z } = this.#walker.position, deck = this.#presence.carrier, yaw = this.#me.place.yaw;
    let best: Vehicle | null = null, least = Infinity;
    for (const v of vehicles.all) {
      if (!v.alive || Math.abs(v.position.y - y) > 5 || Math.abs(v.position.x - x) + Math.abs(v.position.z - z) > 160) continue;
      if (v === deck) {
        best = v;
        break;
      }
      if (Math.abs(v.speed) > 5) continue;
      // Of two cars side by side the one in front of the eyes.
      const d = distanceTo(v, x, z), score = d + Math.abs(angleDelta(yaw, Math.atan2(x - v.position.x, z - v.position.z))) * 0.5;
      if (d < BOARD_WITHIN && score < least) [best, least] = [v, score];
    }
    if (best) this.enter(best);
  }

  enter(vehicle: Vehicle, seat?: string): boolean {
    const vehicles = this.#ctx.services.tryGet('vehicles'), { mode } = this.#me;
    if (!vehicles || !vehicle.alive || (mode !== 'foot' && mode !== 'swim' && mode !== 'activity') || this.#exit) return false;
    const { x, y, z } = this.#walker.position, id = seat ?? this.#chooseSeat(vehicle, [x, y, z]);
    if (!id) return false;
    this.#me.endActivity();
    // Long things are only walked to when their door is at hand; to a wheelhouse high up or out of the water there is no way.
    const door = doorOf(vehicles, vehicle, id), far = vehicle.def.dimensions.length > 14 && (Math.hypot(door.x - x, door.z - z) > 8 || Math.abs(door.y - y) > 1);
    if (distanceTo(vehicle, x, z) > BOARD_WITHIN || far || mode === 'swim') {
      const other = vehicle.occupants.get(id);
      if (other) vehicles.leave(other);
      if (!vehicles.enter(this.#me, vehicle, id)) return false;
      this.#sit(vehicle, id);
      return true;
    }
    this.#intent.crouch = false;
    this.#walker.crouch(false);
    this.boarding = new Boarding(vehicles, this.#me, vehicle, id, (phase) => this.#ctx.events.emit('player:boarding', { phase }));
    return true;
  }

  /** The wheel, also when somebody holds it; but nobody drags the captain off a ferry or the driver out of a tram. */
  #chooseSeat(v: Vehicle, from: Vec3): string | null {
    const driver = v.def.seats.find((s) => s.role === 'driver')?.id ?? null, sitting = driver ? v.occupants.get(driver) : undefined;
    const crew = v.def.kind === 'rail' || v.def.dimensions.length > 14 || sitting?.tags.has('friend');
    if (driver && (!sitting || !crew)) return driver;
    return this.#ctx.services.tryGet('vehicles')?.freeSeat?.(v, from, 'passenger') ?? v.def.seats.find((s) => !v.occupants.has(s.id))?.id ?? null;
  }

  /** On foot, every fixed step. True while the body is in the hands of a door and must not walk. */
  step(dt: number, broken: boolean): boolean {
    if (this.#exit) return this.#climbOut(dt);
    const b = this.boarding;
    if (!b) return false;
    this.#intent.takeBoard();
    const state = b.phase === 'walk' && (broken || this.#intent.moved) ? 'cancelled' : b.step(dt);
    if (state === 'going') {
      // Half inside the car the body would push it away.
      this.#walker.probe.body.setEnabled(!this.atDoor);
      return b.phase !== 'walk';
    }
    this.boarding = null;
    if (state === 'inside') this.#sit(b.vehicle, b.seat);
    else {
      b.close();
      this.#ctx.events.emit('player:boarding', { phase: 'cancelled' });
      const { x, y, z } = this.#walker.position;
      this.#walker.probe.body.setEnabled(true);
      this.#walker.place(x, y, z);
    }
    return true;
  }

  #sit(vehicle: Vehicle, seat: string): void {
    this.vehicle = vehicle;
    this.#walker.leaveCarrier(false);
    this.#walker.probe.body.setEnabled(false);
    this.#driving = new Driving(this.#input, vehicle, seat);
    // The vehicles module has chosen the pose for this seat.
    this.#presence.forget();
    this.#me.setMode('vehicle');
  }

  /** In the seat, every fixed step. */
  drive(free: boolean): void {
    const v = this.vehicle!, d = this.#driving!;
    if (v.occupants.get(d.seat) !== this.#me) return this.standUp(null, null);
    d.write(free);
    Object.assign(this.#walker.position, v.position);
    if (this.#intent.takeBoard()) this.exit();
  }

  /** In the seat, every frame. */
  frame(free: boolean): void {
    if (free) this.#driving?.switches();
  }

  /** Hands off the wheel: the driver is dead. */
  letGo(): void {
    this.#driving?.write(false);
  }

  exit(): void {
    const v = this.vehicle, d = this.#driving, vehicles = this.#ctx.services.tryGet('vehicles');
    if (!v || !d || !vehicles) return;
    const speed = Math.hypot(v.velocity.x, v.velocity.z), { seat } = d, velocity: Vec3 = [v.velocity.x, v.velocity.y, v.velocity.z], to = vehicles.leave(this.#me);
    if (!to) {
      this.#ctx.events.emit('ui:toast', { text: { tr: 'Burada inecek yer yok.', en: 'There is no room to get out here.' } });
      return;
    }
    this.standUp(to, speed > BAIL_SPEED ? velocity : null);
    if (speed > BAIL_SPEED) this.#me.damage?.({ amount: (speed - BAIL_SPEED) * 1.5, type: 'fall' });
    if (speed > BAIL_SPEED || !v.alive || Math.hypot(to[0] - v.position.x, to[2] - v.position.z) > 6) return;
    const door = v.def.seats.find((s) => s.id === seat)?.door;
    if (door) v.setDoor?.(door, 1);
    this.#exit = { way: wayOut(v, seat, to), time: 0, close: () => door && v.setDoor?.(door, 0) };
    this.#walker.probe.body.setEnabled(false);
  }

  /** Out of the seat, wanted or not. `to` = place beside the vehicle, `velocity` = thrown out. */
  standUp(to: Vec3 | null, velocity: Vec3 | null): void {
    const v = this.vehicle, w = this.#walker;
    this.#driving?.end();
    this.#driving = null;
    this.vehicle = null;
    w.probe.body.setEnabled(true);
    const { x, y, z } = v?.position ?? w.position;
    w.place(to?.[0] ?? x, to?.[1] ?? y + (v?.def.dimensions.height ?? 0) + 0.1, to?.[2] ?? z);
    this.#presence.snap();
    if (this.#me.alive) this.#me.setMode('foot');
    if (velocity) this.#me.knock(velocity);
  }

  #climbOut(dt: number): boolean {
    const { way } = this.#exit!, t = (this.#exit!.time += dt);
    way.hold(this.#me, Math.min(t, way.seconds));
    if (t < way.seconds) return true;
    this.cancel();
    const { x, y, z, yaw } = way.end;
    this.#me.hold(way.end, 'idle', 1, true);
    this.#walker.place(x, y, z);
    this.#presence.snap();
    this.#me.yaw = yaw;
    return true;
  }

  dispose(): void {
    this.cancel();
    this.#driving?.end();
  }
}
