/**
 * Additions of the `vehicles` and `cars` modules, and the rules both sides rely on.
 *
 * Frame. The origin of a vehicle is the middle of the model on the ground, so `place` and `spawn` take a point on the road.
 * `vehicle.position` and `vehicle.yaw` follow the picture (interpolated between two physics steps) and change once per frame,
 * before other modules update; inside `fixedUpdate` read `vehicle.body`.
 *
 * Controls. `steer` + = right. `throttle` below 0 asks for reverse gear. For the player `brake` at a standstill also turns into
 * reverse, as in every game; a computer driver can stand on the brake as long as it likes.
 *
 * Modes. `dynamic`: a controller moves the body. `kinematic`: call `place` once per frame or step with the real velocity; lean on
 * slopes, wheels and steering follow by themselves. When something dynamic is about to hit a kinematic vehicle it becomes
 * `dynamic` by itself (check `mode` before you `place`); set `kinematic` again to go on. A dynamic vehicle that stands still
 * without a driver becomes `parked` by itself, and a parked one that is hit wakes up.
 *
 * Tags of a spawn. `owned` = using it is no theft, `locked` = the door has to be broken, `mission` = never despawned by others.
 *
 * People. A moving vehicle hurts people and animals it touches (`damage` with type `collision` and an impulse). `enter` sits people
 * down at once; walking to the door and climbing in is the business of the caller. Occupants with a `CharacterHandle` (`handle`
 * of an `Npc`, `character` of the player) are placed on their seats every frame.
 */
import type { Vector3 } from 'three/webgpu';
import type { EntityRef } from '../entities.ts';
import type { Lod, MeshData, ModelData } from '../model.ts';
import type { SurfaceType } from '../world.ts';
import type { Vehicle } from '../vehicles.ts';
import type { Vec3 } from '../common.ts';

/** One wheel as the tyre model sees it; the same objects every step. */
export interface WheelState {
  /** Radians the wheel has turned, forwards positive. */
  spin: number;
  /** Radians per second. */
  omega: number;
  /** `rotation.y` of the steered wheel: positive = left. */
  steer: number;
  /** Metres the hub sits above (+) or below (-) its place in the model. */
  lift: number;
  grounded: boolean;
  /** Newtons on the road. */
  load: number;
  /** 0 = rolls, 1 = at the limit, above = slides. */
  slip: number;
  surface: SurfaceType;
  /** Contact point in the world. */
  point: { x: number; y: number; z: number };
}

export type Indicators = 'off' | 'left' | 'right' | 'hazard';

declare module '../vehicles.ts' {
  interface VehicleController {
    readonly wheels?: readonly WheelState[];
    /** 0..1 how hard the engine works. */
    readonly load?: number;
    /** Stop lamps on. */
    readonly braking?: boolean;
    /** The vehicle was put somewhere else or changed its mode: forget springs and speeds. */
    reset?(): void;
  }

  interface Vehicle {
    /** Order of `def.wheels`; undefined unless a car or bike is driven by physics. */
    readonly wheels?: readonly WheelState[];
    readonly load?: number;
    /** 0..1 loudest slide of all wheels, for sound and smoke. */
    readonly skid?: number;
    readonly braking?: boolean;
    indicators?: Indicators;
    /** Horn and indicators of a broken-into car go off for a while. */
    readonly alarm?: boolean;
    /** Burning vehicles explode after a few seconds. */
    readonly burning?: boolean;
    /** 0..1 share of the body under water. */
    readonly submerged?: number;
    /** 0 = shut, 1 = wide open. Door nodes of the seats, `bonnet`, `boot`; `null` = all doors, for buses at a stop. */
    setDoor?(node: string | null, open: number): void;
    /** Seat in the world: feet of the character and where it looks. */
    seatAt?(seat: string): { position: Vec3; yaw: number } | null;
    /** `place` puts the wheels of a kinematic car on the ground it finds near the given height. False = the given height counts, as in a tunnel. Default true. */
    onGround?: boolean;
  }

  interface VehicleService {
    /** Vehicle this person or animal sits in. */
    vehicleOf?(who: EntityRef): Vehicle | null;
    /** Place in front of the door of a seat, for walking there. */
    doorOf?(vehicle: Vehicle, seat: string): { position: Vec3; yaw: number } | null;
    /** Best free seat for somebody who stands there; `driver` first unless `role` says otherwise. */
    freeSeat?(vehicle: Vehicle, from: Vec3, role?: 'driver' | 'passenger'): string | null;
    /** Definitions that failed to load or build, with the reason. They no longer spawn. */
    readonly broken?: ReadonlyMap<string, string>;
  }
}

declare module '../render.ts' {
  interface LightHandle {
    /** Unit vector of a spot light; write into it to turn the lamp. */
    readonly direction?: Vector3 | null;
  }
}

declare module '../events.ts' {
  interface GameEventMap {
    /** Thrown off a motorcycle or through the windscreen. `velocity` in m/s, ready for `player.knock`. */
    'vehicle:thrown': { vehicle: Vehicle; who: EntityRef; velocity: Vec3 };
    /** Glass broken or lock forced: `active` = the alarm howls. */
    'vehicle:alarm': { vehicle: Vehicle; active: boolean };
    /** The engine drowned and the vehicle goes down. */
    'vehicle:sinking': { vehicle: Vehicle };
    /** Something changed the mode, for example a crash into a kinematic traffic car. */
    'vehicle:mode': { vehicle: Vehicle; mode: Vehicle['mode']; previous: Vehicle['mode'] };
  }
}

declare module '../characters.ts' {
  interface CharacterHandle {
    /** Radians, turned after `yaw` about the point `position`: nose up, right side down. The seat of a leaning motorcycle or of a car on a slope writes it. */
    readonly tilt?: { pitch: number; roll: number };
    /** What it sits on, written by `vehicles`, null on foot. Chooses the clip: `sit-ride.motorcycle`, `sit-ride.bicycle`. */
    mount?: 'car' | 'motorcycle' | 'bicycle' | null;
  }
}

/** Lamps found in the model by their material. */
export type LampKind = 'head' | 'tail' | 'left' | 'right' | 'reverse' | 'siren-a' | 'siren-b';

export interface LampSpot {
  kind: LampKind;
  position: Vec3;
  /** Way the lamp shines: -1 = forwards (-Z), 1 = backwards. */
  facing: -1 | 1;
  /** Metres across. */
  size: number;
}

export interface VehicleModel {
  /** Without the lamps. */
  data: ModelData;
  /** Everything that glows, in the frame of the model; `materials` holds the number of the lamp kind. */
  lampMesh: MeshData | null;
  /** Vertices of `lampMesh` that sit on a moving part (`steering`, `boot`): from, and up to but not including `to`. */
  lampParts: Array<{ node: string; from: number; to: number }>;
  lamps: LampSpot[];
  /** Free space around every seat, in the order of `def.seats`; only with level 0. */
  rooms?: SeatRoom[];
}

/** What a body on a seat must not touch. Metres seen from `SeatDef.position`. */
export interface SeatRoom {
  /** Lowest surface over the head at z = -0.6, -0.5 ... 0.8; 9 = open sky. */
  roof: number[];
  /** Floor in front of the seat; null = none, legs hang free. */
  floor: number | null;
  /** z of the first thing in front of feet, knees and face at y = -0.6, -0.5 ... 0.8; -9 = nothing. */
  front: number[];
  /** Free width for the elbows to the left and to the right of the middle. */
  sides: [left: number, right: number];
  /** The same for the shoulders. */
  shoulders: [left: number, right: number];
  /** Middle of the steering wheel, its upward direction in the plane of the rim, and its radius. */
  wheel: { at: Vec3; up: Vec3; radius: number } | null;
  /** Flown with a stick between the knees and a lever on the left. */
  stick?: boolean;
}

declare module '../jobs.ts' {
  interface JobMap {
    /** Builds one level of one vehicle; levels 1 and 2 come back as a single node. */
    'vehicles/model': { in: { id: string; lod: Lod; livery?: string }; out: VehicleModel };
  }
}
