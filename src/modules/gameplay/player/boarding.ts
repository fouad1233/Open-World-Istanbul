/** Getting into a vehicle: around it to the door, pull out whoever sits there, climb in. */
import type { EntityRef, SeatDef, Vec3, Vehicle, VehicleService } from '@contracts';
import { angleDelta, clamp, smoothstep } from '@core';

/** Metres between the door handle and somebody who has arrived. */
const ARRIVED = 0.32;
const GIVE_UP = 5, SLOW = 4;
const STEAL_SECONDS = 1, ENTER_SECONDS = 0.72;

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

/** What the boarding needs from the player. */
export interface Boarder extends EntityRef {
  readonly place: Place;
  /** Puts the body somewhere without physics. */
  hold(at: Place, animation: 'enter-car' | 'exit-car'): void;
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
  #from: Place | null = null;

  constructor(vehicles: VehicleService, who: Boarder, vehicle: Vehicle, seat: string, onPhase: (phase: BoardingPhase) => void) {
    this.#vehicles = vehicles;
    this.#who = who;
    this.vehicle = vehicle;
    this.seat = seat;
    this.#onPhase = onPhase;
    onPhase('walk');
  }

  step(dt: number): BoardingState {
    const v = this.vehicle;
    this.#time += dt;
    this.wish.x = this.wish.z = this.wish.speed = 0;
    if (!v.alive || v.health <= 0) return this.#stop();
    if (this.phase === 'walk') return this.#walk();
    if (this.phase === 'steal') {
      if (this.#time < STEAL_SECONDS) return 'going';
      const victim = v.occupants.get(this.seat);
      if (victim) this.#vehicles.leave(victim);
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
    const aim = length > 14 ? { x: door.x, z: door.z } : (() => {
      const to = wayAround(half, local(v, me.x, me.z), local(v, door.x, door.z));
      return world(v, to.x, to.z);
    })();
    const dx = aim.x - me.x, dz = aim.z - me.z, d = Math.hypot(dx, dz) || 1;
    if (away > ARRIVED && this.#time < GIVE_UP) {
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

  /** Into the seat, in the frame of the vehicle: it may still roll. */
  #climb(): BoardingState {
    const v = this.vehicle, node = seatOf(v, this.seat)?.door ?? null;
    if (!this.#from) {
      const me = this.#who.place, at = local(v, me.x, me.z);
      this.#from = { x: at.x, y: me.y - v.position.y, z: at.z, yaw: me.yaw - v.yaw };
      if (node) v.setDoor?.(node, 1);
    }
    const t = Math.min(1, this.#time / ENTER_SECONDS), seat = seatPlace(v, this.seat), a = this.#from;
    // Into a wheelhouse far inside a ship nobody can be shown climbing.
    if (Math.hypot(seat.x - this.#who.place.x, seat.z - this.#who.place.z) < 3) {
      const k = smoothstep(0.25, 1, t), turn = smoothstep(0, 0.8, t), start = world(v, a.x, a.z), y = v.position.y + a.y, yaw = v.yaw + a.yaw;
      this.#who.hold({ x: start.x + (seat.x - start.x) * k, y: y + (seat.y - y) * k, z: start.z + (seat.z - start.z) * k, yaw: yaw + angleDelta(yaw, seat.yaw) * turn }, 'enter-car');
    }
    if (t < 1) return 'going';
    if (node) v.setDoor?.(node, 0);
    return this.#vehicles.enter(this.#who, v, this.seat) ? 'inside' : 'cancelled';
  }

  #next(phase: BoardingPhase): void {
    this.phase = phase;
    this.#time = 0;
    this.#onPhase(phase);
  }

  #stop(): BoardingState {
    const node = seatOf(this.vehicle, this.seat)?.door;
    if (node && this.phase !== 'walk') this.vehicle.setDoor?.(node, 0);
    return 'cancelled';
  }
}

/** Where the climb out starts and ends, for the picture. */
export function exitPath(v: Vehicle, seat: string, to: Vec3): (t: number) => Place {
  const s = seatPlace(v, seat), yaw = s.yaw + (local(v, to[0], to[2]).x < 0 ? 1 : -1) * (Math.PI / 2) * 0.9;
  return (t) => {
    const k = smoothstep(0.1, 0.85, t);
    return { x: s.x + (to[0] - s.x) * k, y: s.y + (to[1] - s.y) * smoothstep(0.2, 0.9, t), z: s.z + (to[2] - s.z) * k, yaw: s.yaw + angleDelta(s.yaw, yaw) * k };
  };
}
