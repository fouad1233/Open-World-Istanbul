/** Getting into a vehicle: around it to the door, pull out whoever sits there, climb in. */
import type { AnimationId, EntityRef, SeatDef, Vec3, Vehicle, VehicleService } from '@contracts';
import { angleDelta, clamp, smoothstep } from '@core';
import { CAR_DOOR } from '@kit/person/motion/index.ts';

/** Metres between the door handle and somebody who has arrived. */
const ARRIVED = 0.32;
const GIVE_UP = 7, SLOW = 4;
/** Seconds in which somebody who walks gets ahead by a step, otherwise something is in the way. */
const PATIENCE = 0.6;
/** Metres; longer vehicles are entered directly unless their door is at hand. */
export const LONG = 14;
/** Metres from the quay to the seat of a boat that somebody jumps. */
const HOP = 7, HOP_SECONDS = 0.8;
/** `PULL` = the moment the hand has got hold of the driver. */
const STEAL_SECONDS = 1.05, PULL = 0.6, CLIMB_SECONDS = 0.72;
/** The door is open when the hand would reach it. */
const REACH = 1.1;
/** Clips for the left door of a car: how much faster than drawn, seconds they then take. */
const IN = { rate: 1.6, seconds: 1.12 }, OUT = { rate: 1.6, seconds: 1.1 };
/** Seconds for the half step between the place where the clip begins or ends and the free place beside the car. */
const LINE_UP = 0.16;

export interface Place { x: number; y: number; z: number; yaw: number }

/** Free space to keep to the bodywork while walking around it. */
const MARGIN = 0.5;

/**
 * Next point to walk to when a box-shaped vehicle may be in the way. Everything in the frame of the vehicle: x right, z back.
 * Straight to the goal when nothing is between, otherwise the corner that makes the way shortest.
 */
export function wayAround(half: { x: number; z: number }, from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number } {
  const hx = half.x + 0.2, hz = half.z + 0.2;
  if (!crosses(hx, hz, from, to)) return to;
  const cx = half.x + MARGIN, cz = half.z + MARGIN;
  let best = to, length = Infinity;
  for (const x of [-cx, cx]) for (const z of [-cz, cz]) {
    const corner = { x, z };
    if (crosses(hx, hz, from, corner) || Math.hypot(x - from.x, z - from.z) < 0.15) continue;
    // Behind the first corner there may be a second one.
    const rest = crosses(hx, hz, corner, to) ? Math.min(2 * cx, 2 * cz) + Math.hypot(x - to.x, z - to.z) : Math.hypot(x - to.x, z - to.z);
    const l = Math.hypot(x - from.x, z - from.z) + rest;
    if (l < length) [length, best] = [l, corner];
  }
  return best;
}

function crosses(hx: number, hz: number, a: { x: number; z: number }, b: { x: number; z: number }): boolean {
  let enter = 0, leave = 1;
  for (const [p, d, h] of [[a.x, b.x - a.x, hx], [a.z, b.z - a.z, hz]] as const) {
    if (Math.abs(d) < 1e-6) {
      if (Math.abs(p) >= h) return false;
      continue;
    }
    const s = (-h - p) / d, t = (h - p) / d;
    enter = Math.max(enter, Math.min(s, t));
    leave = Math.min(leave, Math.max(s, t));
  }
  return enter < leave - 1e-6;
}

const local = (v: Vehicle, x: number, z: number): { x: number; z: number } => {
  const dx = x - v.position.x, dz = z - v.position.z, c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
};
const world = (v: Vehicle, x: number, z: number): { x: number; z: number } => {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  return { x: v.position.x + x * c + z * s, z: v.position.z - x * s + z * c };
};

export const seatOf = (v: Vehicle, id: string): SeatDef | undefined => v.def.seats.find((s) => s.id === id);

/** In front of the door. */
export function doorOf(vehicles: VehicleService, v: Vehicle, seat: string): Place {
  const known = vehicles.doorOf?.(v, seat);
  if (known) return { x: known.position[0], y: known.position[1], z: known.position[2], yaw: known.yaw };
  const s = seatOf(v, seat), [ex, ey, ez] = s?.entry ?? [-v.def.dimensions.width / 2 - 0.5, 0, 0], at = world(v, ex, ez);
  // Looks at the vehicle: to the right from the left side, to the left from the right side.
  return { x: at.x, y: v.position.y + ey, z: at.z, yaw: v.yaw + (ex < (s?.position[0] ?? 0) ? -Math.PI / 2 : Math.PI / 2) };
}

export function seatPlace(v: Vehicle, seat: string): Place {
  const known = v.seatAt?.(seat);
  if (known) return { x: known.position[0], y: known.position[1], z: known.position[2], yaw: known.yaw };
  const [x, y, z] = seatOf(v, seat)?.position ?? [0, 0, 0], at = world(v, x, z);
  return { x: at.x, y: v.position.y + y, z: at.z, yaw: v.yaw };
}

/** Metres from the bodywork, not from the middle: a ferry is near when its side is near. */
export function distanceTo(v: Vehicle, x: number, z: number): number {
  const p = local(v, x, z), { width, length } = v.def.dimensions;
  return Math.hypot(Math.max(0, Math.abs(p.x) - width / 2), Math.max(0, Math.abs(p.z) - length / 2));
}

/** Can one walk to this door from here? Nobody runs around a ferry or a train, or up to a wheelhouse. */
export function doorAtHand(vehicles: VehicleService, v: Vehicle, seat: string, from: Vec3): boolean {
  if (v.def.dimensions.length <= LONG) return true;
  const door = doorOf(vehicles, v, seat), sameSide = local(v, door.x, door.z).x * local(v, from[0], from[2]).x > 0;
  return sameSide && Math.hypot(door.x - from[0], door.z - from[2]) < 8 && Math.abs(door.y - from[1]) < 1;
}

/** What the boarding needs from the player. */
export interface Boarder extends EntityRef {
  readonly carrier: EntityRef | null;
  readonly place: Place;
  /** Puts the body somewhere without physics. `cut` = the clip begins where the last one stood, no soft change. */
  hold(at: Place, animation: AnimationId, rate?: number, cut?: boolean): void;
}

/** A way of the body with its pose, `t` in seconds. */
export interface Passage {
  seconds: number;
  hold(who: Boarder, t: number): void;
}

/**
 * The clips `enter-car` and `exit-car` move the body themselves, from the road on the left to the seat; the origin stays in the seat.
 * They fit the left door of a car. Everywhere else the body glides and changes its pose on the way.
 */
const hasClip = (v: Vehicle, s: SeatDef | undefined): boolean => v.def.kind === 'car' && s !== undefined && s.pose !== 'stand' && s.entry !== undefined && s.entry[0] < s.position[0];

/** Where the clips begin and end: on the road beside the seat, looking ahead. */
function besideSeat(v: Vehicle, seat: Place): Place {
  const c = Math.cos(v.yaw), s = Math.sin(v.yaw);
  return { x: seat.x - c * CAR_DOOR.side, y: seat.y + CAR_DOOR.ground, z: seat.z + s * CAR_DOOR.side, yaw: v.yaw };
}

const mix = (a: Place, b: Place, k: number, out: Place): Place => {
  out.x = a.x + (b.x - a.x) * k;
  out.y = a.y + (b.y - a.y) * k;
  out.z = a.z + (b.z - a.z) * k;
  out.yaw = a.yaw + angleDelta(a.yaw, b.yaw) * k;
  return out;
};

/** On the way to a saddle one stands: the clip for sitting is made for the low seat of a car. */
const posture = (v: Vehicle, s: SeatDef | undefined): AnimationId => (s?.pose === 'stand' || v.def.kind === 'bike' || v.def.kind === 'bicycle' ? 'idle' : 'sit-ride');

/** From where somebody stands into the seat. The vehicle may still roll: everything is kept in its frame. */
export function wayIn(v: Vehicle, seat: string, from: Place): Passage {
  const s = seatOf(v, seat), at = local(v, from.x, from.z), high = from.y - v.position.y, turned = from.yaw - v.yaw, p: Place = { ...from };
  const start = (): Place => ({ ...world(v, at.x, at.z), y: v.position.y + high, yaw: v.yaw + turned });
  if (hasClip(v, s)) return {
    seconds: LINE_UP + IN.seconds,
    hold(who, t) {
      const inside = seatPlace(v, seat);
      if (t < LINE_UP) who.hold(mix(start(), { ...besideSeat(v, inside), y: v.position.y + high }, t / LINE_UP, p), 'idle');
      else who.hold(inside, 'enter-car', IN.rate, true);
    },
  };
  const { x: sx, z: sz } = seatPlace(v, seat), away = Math.hypot(sx - from.x, sz - from.z);
  // From the quay over the gunwale: a jump with a little height.
  if (v.def.kind === 'boat' && away < HOP) return {
    seconds: HOP_SECONDS,
    hold(who, t) {
      const k = t / HOP_SECONDS, now = mix(start(), seatPlace(v, seat), k, p);
      now.y += Math.sin(k * Math.PI) * 0.5;
      who.hold(now, k < 0.85 ? 'jump' : posture(v, s));
    },
  };
  return {
    seconds: CLIMB_SECONDS,
    hold(who, t) {
      const inside = seatPlace(v, seat), k = smoothstep(0.15, 1, t / CLIMB_SECONDS);
      // Into a wheelhouse far inside a ship nobody can be shown climbing.
      if (Math.hypot(inside.x - from.x, inside.z - from.z) < 3) who.hold(mix(start(), inside, k, p), k < 0.25 ? 'idle' : posture(v, s));
    },
  };
}

/** Out of the seat to a place beside the vehicle. */
export function wayOut(v: Vehicle, seat: string, to: Vec3): Passage & { end: Place } {
  const s = seatOf(v, seat), first = seatPlace(v, seat), left = local(v, to[0], to[2]).x < 0, p: Place = { ...first }, beside = besideSeat(v, first);
  if (left && hasClip(v, s) && Math.hypot(beside.x - to[0], beside.z - to[2]) < 0.9) {
    // The clip ends right at the sill, for wide cars even inside the bodywork: one more half step to the free place.
    const start: Place = { ...beside, y: to[1] }, end: Place = { x: to[0], y: to[1], z: to[2], yaw: beside.yaw };
    return {
      seconds: OUT.seconds + LINE_UP, end,
      hold(who, t) {
        if (t < OUT.seconds) who.hold(seatPlace(v, seat), 'exit-car', OUT.rate);
        else who.hold(mix(start, end, (t - OUT.seconds) / LINE_UP, p), 'idle', 1, true);
      },
    };
  }
  const end: Place = { x: to[0], y: to[1], z: to[2], yaw: v.yaw + (left ? 1 : -1) * 1.4 };
  return {
    seconds: CLIMB_SECONDS, end,
    hold(who, t) {
      const k = smoothstep(0.1, 0.85, t / CLIMB_SECONDS);
      who.hold(mix(first, end, k, p), k < 0.4 ? posture(v, s) : 'idle');
    },
  };
}

export type BoardingPhase = 'walk' | 'steal' | 'enter';
export type BoardingState = 'going' | 'inside' | 'cancelled';

export class Boarding {
  phase: BoardingPhase = 'walk';
  readonly vehicle: Vehicle;
  readonly seat: string;
  /** Direction and speed the legs should go now; the player's own walking code does the rest. */
  readonly wish = { x: 0, z: 0, speed: 0 };
  readonly #vehicles: VehicleService;
  readonly #who: Boarder;
  readonly #onPhase: (phase: BoardingPhase) => void;
  #time = 0;
  #way: Passage | null = null;
  #open = false;
  readonly #mark = { x: Infinity, z: 0, time: 0 };
  #blocked = false;

  constructor(vehicles: VehicleService, who: Boarder, vehicle: Vehicle, seat: string, onPhase: (phase: BoardingPhase) => void) {
    this.#vehicles = vehicles;
    this.#who = who;
    this.vehicle = vehicle;
    this.seat = seat;
    this.#onPhase = onPhase;
    onPhase('walk');
    // Between the quay and a boat there is water: nobody walks to its door.
    if (vehicle.def.kind === 'boat') this.#next('enter');
  }

  step(dt: number): BoardingState {
    const v = this.vehicle;
    this.#time += dt;
    this.wish.x = this.wish.z = this.wish.speed = 0;
    if (!v.alive || v.health <= 0) return this.#stop();
    if (this.phase === 'walk') return this.#walk();
    if (this.phase === 'steal') {
      this.#pull();
      if (this.#time < STEAL_SECONDS) return 'going';
      this.#next('enter');
    }
    return this.#climb();
  }

  #walk(): BoardingState {
    const v = this.vehicle, me = this.#who.place, door = doorOf(this.#vehicles, v, this.seat);
    const away = Math.hypot(door.x - me.x, door.z - me.z);
    if (away > 25 || Math.abs(v.speed) > SLOW) return this.#stop();
    const { width, length } = v.def.dimensions, half = { x: width / 2, z: length / 2 };
    // The deck of a ship is no obstacle, and nobody walks around a ferry.
    const aim = length > LONG ? { x: door.x, z: door.z } : (() => {
      const to = wayAround(half, local(v, me.x, me.z), local(v, door.x, door.z));
      return world(v, to.x, to.z);
    })();
    const dx = aim.x - me.x, dz = aim.z - me.z, d = Math.hypot(dx, dz) || 1;
    if (away < REACH) this.#door(true);
    if (this.#time - this.#mark.time > PATIENCE) {
      this.#blocked = Math.hypot(me.x - this.#mark.x, me.z - this.#mark.z) < 0.25;
      Object.assign(this.#mark, { x: me.x, z: me.z, time: this.#time });
    }
    if (away > ARRIVED && this.#time < GIVE_UP && !this.#blocked) {
      this.wish.x = dx / d;
      this.wish.z = dz / d;
      this.wish.speed = clamp(away * 3, 1.2, 4.2);
      return 'going';
    }
    // Something stands at the door: climb in from here if the vehicle is within reach of the arms.
    if (away > ARRIVED && distanceTo(v, me.x, me.z) > 1.4) return this.#stop();
    const other = v.occupants.get(this.seat);
    this.#next(other && other !== this.#who ? 'steal' : 'enter');
    return 'going';
  }

  /** Bends into the car, grabs the driver and pulls. */
  #pull(): void {
    const v = this.vehicle, me = this.#who.place, victim = v.occupants.get(this.seat);
    this.#door(true);
    this.#who.hold({ ...me, yaw: me.yaw + angleDelta(me.yaw, doorOf(this.#vehicles, v, this.seat).yaw) * 0.2 }, 'pickup', 1.5);
    if (victim && this.#time > PULL) this.#vehicles.leave(victim);
  }

  #climb(): BoardingState {
    const v = this.vehicle, way = (this.#way ??= wayIn(v, this.seat, { ...this.#who.place }));
    this.#door(true);
    way.hold(this.#who, Math.min(this.#time, way.seconds));
    if (this.#time < way.seconds) return 'going';
    this.#door(false);
    return this.#vehicles.enter(this.#who, v, this.seat) ? 'inside' : 'cancelled';
  }

  #door(open: boolean): void {
    if (open === this.#open) return;
    this.#open = open;
    const node = seatOf(this.vehicle, this.seat)?.door;
    if (node) this.vehicle.setDoor?.(node, open ? 1 : 0);
  }

  #next(phase: BoardingPhase): void {
    this.phase = phase;
    this.#time = 0;
    this.#onPhase(phase);
  }

  #stop(): BoardingState {
    this.close();
    return 'cancelled';
  }

  /** The player has changed his mind. */
  close(): void {
    this.#door(false);
  }
}
