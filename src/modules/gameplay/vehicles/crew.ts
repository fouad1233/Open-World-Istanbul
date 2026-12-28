import type { AnimationId, CharacterHandle, EntityRef, GameContext, PhysicsService, Vec3, Vehicle } from '@contracts';
import '@contracts/ext/vehicles.ts';
import type { VehicleActor } from './actor.ts';
import { twoWheeled } from './body.ts';
import { exitSpot, seatOf, seatPoint } from './seats.ts';
import { pitchOf, rollOf } from './quat.ts';
import { Sitter } from './sitter.ts';

/** Seconds a car alarm howls, and how long it does so once the thief has started the engine: a chirp, not a headache. */
const ALARM = 7, SILENCED = 1.2;
/** Seconds after which nobody is the victim of a theft any more. */
const VICTIM = 6;

/** Rate of the clip `sit-ride.bicycle` per metre per second: one turn of the cranks every 4.5 m. */
const CRANK = 0.19;

/** `pace` = rate at which somebody on a bicycle pedals now. */
interface Place { vehicle: VehicleActor; seat: string; pace: number; sitter: Sitter | null }

const handleOf = (who: EntityRef): CharacterHandle | undefined => (who as { handle?: CharacterHandle }).handle ?? (who as { character?: CharacterHandle }).character;

/** Who sits where: getting in and out, theft, broken windows, and the figures on the seats. */
export class Crew {
  /** Told when a window is broken from outside: door node or null. */
  onBreak: (v: VehicleActor, node: string | null) => void = () => {};
  readonly #ctx: GameContext;
  readonly #physics: PhysicsService;
  readonly #inside = new Map<EntityRef, Place>();
  /** Drivers who were pulled out a moment ago. */
  readonly #victims = new Map<VehicleActor, { who: EntityRef; at: number }>();

  constructor(ctx: GameContext, physics: PhysicsService) {
    this.#ctx = ctx;
    this.#physics = physics;
  }

  vehicleOf(who: EntityRef): VehicleActor | null {
    return this.#inside.get(who)?.vehicle ?? null;
  }

  enter(who: EntityRef, v: VehicleActor, id: string): boolean {
    const seat = seatOf(v, id), sitting = v.occupants.get(id);
    if (!seat || !v.alive || (sitting && sitting !== who)) return false;
    if (sitting === who) return true;
    if (this.#inside.has(who)) this.#take(who);
    const player = who.kind === 'player';
    if (v.locked) {
      v.locked = false;
      if (player) this.#breakIn(v, seat.door ?? null);
    }
    v.occupants.set(id, who);
    const handle = handleOf(who), place: Place = { vehicle: v, seat: id, pace: 1, sitter: handle ? new Sitter(handle, v.posture(id, handle.look?.height ?? 1.76)) : null };
    this.#inside.set(who, place);
    if (seat.role === 'driver') {
      v.forgetSwitch();
      if (!v.flood?.drowned) v.engineOn = true;
      if (player) this.#steal(v);
    }
    if (handle && 'mount' in handle) handle.mount = v.def.kind === 'bike' ? 'motorcycle' : v.def.kind === 'bicycle' ? 'bicycle' : 'car';
    // The clip for the saddle by its name; a figure that knows its mount chooses it by itself.
    if (handle?.playClip && !('mount' in handle) && twoWheeled(v.def) && seat.pose !== 'stand') handle.playClip(v.def.kind === 'bike' ? 'sit-ride.motorcycle' : 'sit-ride.bicycle');
    else handle?.play(this.#pose(v, id));
    this.#seat(place, handle);
    if (handle) handle.ride?.(() => this.#seat(place, handle));
    this.#ctx.events.emit('vehicle:entered', { vehicle: v, who, seat: id });
    return true;
  }

  /** Null when there is no room to get out; `force` finds a way in any case. */
  leave(who: EntityRef, force = false): Vec3 | null {
    const place = this.#inside.get(who);
    if (!place) return null;
    const { vehicle: v, seat: id } = place, seat = seatOf(v, id)!;
    const spot = exitSpot(this.#physics, v, seat) ?? (force ? v.doorAt(id)!.position : null);
    if (!spot) return null;
    if (seat.role === 'driver' && who.kind !== 'player') this.#victims.set(v, { who, at: this.#ctx.time.elapsed });
    this.#take(who, spot);
    return spot;
  }

  /** Off the seat without a way out: thrown, dead or despawned. */
  drop(who: EntityRef): void {
    if (this.#inside.has(who)) this.#take(who);
  }

  clear(v: VehicleActor): void {
    for (const who of [...v.occupants.values()]) this.#take(who);
    this.#victims.delete(v);
  }

  freeSeat(v: Vehicle, from: Vec3, role?: 'driver' | 'passenger'): string | null {
    let best: string | null = null, least = Infinity;
    const [s, c] = [Math.sin(v.yaw), Math.cos(v.yaw)];
    for (const seat of v.def.seats) {
      if (v.occupants.has(seat.id) || (role && seat.role !== role)) continue;
      if (!role && seat.role === 'driver') return seat.id;
      const [x, , z] = seat.entry, d = Math.hypot(v.position.x + x * c + z * s - from[0], v.position.z - x * s + z * c - from[2]);
      if (d < least) [best, least] = [seat.id, d];
    }
    return best;
  }

  /** Every frame, after everything has moved. `characters` has drawn its people by then and asks for the seat itself; this is for simpler figures. */
  update(): void {
    for (const [who, place] of this.#inside) {
      const handle = handleOf(who);
      if (!handle?.ride) this.#seat(place, handle);
      if (place.vehicle.def.kind === 'bicycle') this.#pedal(who, place);
    }
  }

  /** The feet turn as fast as the wheels ask for, and rest when it rolls backwards or stands. */
  #pedal(who: EntityRef, place: Place): void {
    const rate = Math.round(Math.max(0, place.vehicle.speed) * CRANK * 8) / 8, handle = handleOf(who);
    if (rate === place.pace || !handle?.playClip || 'mount' in handle) return;
    place.pace = rate;
    handle.playClip('sit-ride.bicycle', { speed: rate });
  }

  #pose(v: VehicleActor, id: string): AnimationId {
    const { pose } = seatOf(v, id)!;
    return pose === 'stand' ? 'idle' : twoWheeled(v.def) ? 'sit-ride' : pose;
  }

  #seat({ vehicle: v, seat, sitter }: Place, handle: CharacterHandle | undefined): void {
    if (!handle || !sitter) return;
    const leans = sitter.awake();
    seatPoint(v, seatOf(v, seat)!, handle.position, !leans && !handle.tilt, sitter.drop);
    handle.yaw = v.yaw;
    sitter.lean(v.turn, v.yaw);
    if (handle.tilt) {
      handle.tilt.pitch = pitchOf(v.turn);
      handle.tilt.roll = rollOf(v.turn);
    }
  }

  /** `spot` = where somebody else than the player stands from now on; whoever hears `vehicle:left` finds them there. */
  #take(who: EntityRef, spot: Vec3 | null = null): void {
    const { vehicle: v, seat, sitter } = this.#inside.get(who)!;
    sitter?.release();
    this.#inside.delete(who);
    v.occupants.delete(seat);
    const handle = handleOf(who);
    handle?.ride?.(null);
    if (handle?.mount) handle.mount = null;
    if (handle?.tilt) handle.tilt.pitch = handle.tilt.roll = 0;
    if (seatOf(v, seat)!.role === 'driver') {
      v.engineOn = false;
      v.siren = false;
      v.forgetSwitch();
      Object.assign(v.controls, { throttle: 0, brake: 0, steer: 0, handbrake: 0, pitch: 0, roll: 0, yaw: 0, collective: 0, boost: 0, horn: false });
    }
    if (spot && handle && who.kind !== 'player') {
      [handle.position.x, handle.position.y, handle.position.z] = spot;
      handle.play('idle');
    }
    this.#ctx.events.emit('vehicle:left', { vehicle: v, who });
  }

  #breakIn(v: VehicleActor, node: string | null): void {
    this.onBreak(v, node);
    // Old cars have no alarm, and not everybody switches theirs on.
    if (v.salt < 0.35 || v.def.class === 'classic' || v.def.kind === 'bicycle') return;
    v.alarmFor = ALARM;
    this.#ctx.events.emit('vehicle:alarm', { vehicle: v, active: true });
  }

  #steal(v: VehicleActor): void {
    if (v.stolen || v.tags.has('owned')) return;
    v.stolen = true;
    v.alarmFor = Math.min(v.alarmFor, SILENCED);
    const victim = this.#victims.get(v), fresh = victim && this.#ctx.time.elapsed - victim.at < VICTIM;
    this.#victims.delete(v);
    this.#ctx.events.emit('vehicle:stolen', { vehicle: v, from: fresh ? victim.who : null });
  }
}
