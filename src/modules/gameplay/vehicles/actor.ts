import type RAPIER from '@dimforge/rapier3d-compat';
import type {
  DamageInfo, EntityRef, ModelInstance, Point3, Vec3, Vehicle, VehicleControls, VehicleController, VehicleDef, VehicleMode,
} from '@contracts';
import type { Indicators, SeatRoom, WheelState } from '@contracts/ext/vehicles.ts';
import { hash2 } from '@core';
import { onWheels, twoWheeled } from './body.ts';
import { FULL } from './damage.ts';
import { Doors } from './doors.ts';
import { Motion } from './motion.ts';
import { postureOf, type Posture } from './posture.ts';
import type { Quat } from './quat.ts';
import { doorPlace, seatOf, seatPoint } from './seats.ts';
import { Flood } from './water.ts';

/** What a vehicle asks of the service that owns it. */
export interface Yard {
  setMode(v: VehicleActor, mode: VehicleMode): void;
  place(v: VehicleActor, position: Vec3, yaw: number, velocity?: Vec3): void;
  hurt(v: VehicleActor, info: DamageInfo): void;
  explode(v: VehicleActor): void;
  repair(v: VehicleActor): void;
}

/** Height of the figure that must fit through the door, metres. */
const BOARDING = 1.85;
/** Nodes that a blow can tear off or a hand can open. */
/** Not `door.fl/glass`: the pane hangs in its door already. */
const HINGED = /^(door\.[^/]+|bonnet|boot)$/;

export class VehicleActor implements Vehicle {
  id = 0;
  readonly kind = 'vehicle';
  readonly def: VehicleDef;
  readonly livery: string | undefined;
  readonly model: ModelInstance;
  readonly controls: VehicleControls = { throttle: 0, brake: 0, steer: 0, handbrake: 0, pitch: 0, roll: 0, yaw: 0, collective: 0, boost: 0, horn: false };
  readonly tags: Set<string>;
  readonly occupants = new Map<string, EntityRef>();
  readonly motion: Motion;
  readonly doors: Doors;
  readonly radius: number;
  /** Null for boats, aircraft and trains: their controllers know the water better. */
  readonly flood: Flood | null;
  /** 0..1, different for every copy. */
  readonly salt: number;
  controller: VehicleController | null = null;
  health = FULL;
  engineOn = false;
  siren = false;
  locked: boolean;
  indicators: Indicators = 'off';
  onGround = true;
  /** `[primary, secondary]` as last painted. */
  colors: [string, string];
  /** Seconds the alarm still howls. */
  alarmFor = 0;
  /** Seconds since it caught fire, -1 without fire. */
  fire = -1;
  /** Seconds since it blew up, -1 = in one piece. */
  wreck = -1;
  removed = false;
  /** Free space around the seats, in the order of `def.seats`; missing = not measured. */
  rooms: readonly SeatRoom[] | undefined;
  /** Somebody else's property that the player took already. */
  stolen = false;
  body!: RAPIER.RigidBody;
  readonly #yard: Yard;
  readonly #driverSeat: string | null;
  #mode: VehicleMode = 'parked';
  #lights: Vehicle['lights'] = 'off';
  /** The lamps follow the hour until somebody touches the switch. */
  #automatic = true;
  #still = 0;

  constructor(def: VehicleDef, model: ModelInstance, parts: readonly string[], yard: Yard, opts: { color: string; livery?: string; tags?: readonly string[]; seed: number }) {
    this.def = def;
    this.model = model;
    this.livery = opts.livery;
    this.#yard = yard;
    this.tags = new Set([...(def.tags ?? []), def.class, ...(opts.tags ?? [])]);
    this.locked = this.tags.has('locked');
    this.salt = hash2(opts.seed, def.id.length * 7 + 1);
    this.colors = [opts.color, '#1b1c1e'];
    const zs = def.wheels.map((w) => w.position[2]), { length, width, height } = def.dimensions;
    this.motion = new Motion(zs.length ? { front: Math.min(...zs), rear: Math.max(...zs), side: Math.max(0.15, ...def.wheels.map((w) => Math.abs(w.position[0]))) } : { front: -length * 0.3, rear: length * 0.3, side: width * 0.4 }, twoWheeled(def), height);
    this.radius = Math.hypot(length, width) / 2;
    this.doors = new Doors(parts.filter((p) => HINGED.test(p)));
    this.flood = onWheels(def) ? new Flood(def) : null;
    this.#driverSeat = def.seats.find((s) => s.role === 'driver')?.id ?? null;
  }

  get position(): Readonly<Point3> {
    return this.motion.shown.at;
  }
  get turn(): Quat {
    return this.motion.shown.turn;
  }
  get velocity(): Readonly<Point3> {
    return this.motion.velocity;
  }
  get yaw(): number {
    return this.motion.yaw;
  }
  get alive(): boolean {
    return this.wreck < 0 && !this.removed;
  }

  get mode(): VehicleMode {
    return this.#mode;
  }
  set mode(mode: VehicleMode) {
    if (mode !== this.#mode) this.#yard.setMode(this, mode);
  }
  /** For the owner of the body only. */
  modeIs(mode: VehicleMode): void {
    this.#mode = mode;
    this.#still = 0;
  }

  get speed(): number {
    if (this.#mode === 'dynamic' && this.controller) return this.controller.speed;
    if (this.#mode === 'parked') return 0;
    const v = this.velocity;
    return -(v.x * Math.sin(this.yaw) + v.z * Math.cos(this.yaw));
  }
  get rpm(): number {
    if (this.#mode === 'dynamic' && this.controller) return this.controller.rpm;
    return this.engineOn ? led(this.def, Math.abs(this.speed)).rpm : 0;
  }
  get gear(): number {
    if (this.#mode === 'dynamic' && this.controller) return this.controller.gear;
    return !this.engineOn ? 0 : this.speed < -0.5 ? -1 : led(this.def, Math.abs(this.speed)).gear;
  }
  get load(): number {
    return this.#mode === 'dynamic' ? (this.controller?.load ?? 0) : this.engineOn ? 0.35 : 0;
  }
  get wheels(): readonly WheelState[] | undefined {
    return this.#mode === 'dynamic' ? this.controller?.wheels : undefined;
  }
  get skid(): number {
    let most = 0;
    for (const w of this.wheels ?? []) if (w.grounded) most = Math.max(most, w.slip - 0.9);
    return Math.min(1, most);
  }
  get braking(): boolean {
    return this.#mode === 'dynamic' ? (this.controller?.braking ?? false) : this.#mode === 'kinematic' && this.controls.brake > 0.05;
  }

  get lights(): Vehicle['lights'] {
    return this.#lights;
  }
  set lights(state: Vehicle['lights']) {
    this.#lights = state;
    this.#automatic = false;
  }
  /** Once per frame: `dark` = headlights are needed. */
  switchLights(dark: boolean): void {
    if (this.#automatic) this.#lights = this.engineOn && dark ? 'low' : 'off';
  }
  /** New driver, new habits. */
  forgetSwitch(): void {
    this.#automatic = true;
  }

  get alarm(): boolean {
    return this.alarmFor > 0;
  }
  get burning(): boolean {
    return this.fire >= 0;
  }
  get submerged(): number {
    return this.flood?.submerged ?? 0;
  }
  get driver(): EntityRef | null {
    return this.#driverSeat === null ? null : (this.occupants.get(this.#driverSeat) ?? null);
  }

  paint(primary: string, secondary?: string): void {
    this.colors = [primary, secondary ?? this.colors[1]];
    this.model.setPaint(...this.colors);
  }

  place(position: Vec3, yaw: number, velocity?: Vec3): void {
    this.#yard.place(this, position, yaw, velocity);
  }
  damage(info: DamageInfo): void {
    this.#yard.hurt(this, info);
  }
  repair(): void {
    this.#yard.repair(this);
  }
  explode(): void {
    this.#yard.explode(this);
  }

  setDoor(node: string | null, open: number): void {
    this.doors.set(node, open);
  }
  seatAt(id: string): { position: Vec3; yaw: number } | null {
    const seat = seatOf(this, id);
    if (!seat) return null;
    // Whoever climbs in or out has only the clip: as low as the roof asks for.
    const p = seatPoint(this, seat, { x: 0, y: 0, z: 0 }, false, this.posture(id, BOARDING)?.drop);
    return { position: [p.x, p.y, p.z], yaw: this.yaw };
  }
  /** How somebody of this height sits here; null = as the clip has it. */
  posture(id: string, height: number): Posture | null {
    const i = twoWheeled(this.def) ? -1 : this.def.seats.findIndex((s) => s.id === id);
    return i < 0 ? null : postureOf(this.rooms?.[i], this.def.seats[i]!.pose, height);
  }
  doorAt(id: string): { position: Vec3; yaw: number } | null {
    const seat = seatOf(this, id);
    return seat ? doorPlace(this, seat) : null;
  }

  /** Counts how long a driverless vehicle has not moved. */
  rests(dt: number): boolean {
    const v = this.velocity;
    this.#still = v.x * v.x + v.y * v.y + v.z * v.z < 0.01 ? this.#still + dt : 0;
    return this.#still > 1.2;
  }
}

const LED = { rpm: 0, gear: 1 };

/** Engine speed of a car that is moved by hand, for the ear: a plausible gear for its speed. */
function led({ physics: p }: VehicleDef, speed: number): { rpm: number; gear: number } {
  if (!('gears' in p)) {
    LED.rpm = 700 + 1500 * Math.min(1, speed / (p.topSpeedKmh / 3.6));
    return LED;
  }
  const n = p.gears.length, top = p.topSpeedKmh / 3.6, last = p.gears[n - 1] ?? 1, idle = p.redlineRpm * 0.14;
  // Gears change at about 45 % of the red line, as people drive in town.
  LED.gear = n;
  for (let g = 1; g <= n; g++) {
    LED.rpm = Math.max(idle, (speed / top) * p.redlineRpm * 0.95 * (p.gears[g - 1]! / last));
    if (LED.rpm < p.redlineRpm * 0.45 || g === n) {
      LED.gear = g;
      break;
    }
  }
  return LED;
}
