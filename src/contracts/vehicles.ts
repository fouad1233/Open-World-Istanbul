/** Vehicle catalogue entries (content) and running vehicles (gameplay). */
import type RAPIER from '@dimforge/rapier3d-compat';
import type { Lod, ColliderShape } from './model.ts';
import type { ModelInstance } from './render.ts';
import type { EntityRef } from './entities.ts';
import type { LocalText, Vec3 } from './common.ts';
import type { ModelBuilderApi } from './builder.ts';

export type VehicleKind = 'car' | 'bike' | 'bicycle' | 'boat' | 'plane' | 'helicopter' | 'rail' | 'tracked';

export type VehicleClass =
  | 'sedan' | 'hatchback' | 'wagon' | 'suv' | 'pickup' | 'van' | 'minibus' | 'bus' | 'truck' | 'coupe'
  | 'cabrio' | 'classic' | 'sports' | 'super' | 'race' | 'rally' | 'offroad' | 'taxi' | 'police'
  | 'emergency' | 'service' | 'motorcycle' | 'scooter' | 'bicycle' | 'speedboat' | 'fishing' | 'yacht'
  | 'ferry' | 'ship' | 'jetski' | 'airliner' | 'propeller' | 'jet' | 'seaplane' | 'helicopter' | 'tram'
  | 'metro' | 'train' | 'funicular' | 'fun';

export interface WheelDef {
  /** Model node to spin and steer. */
  node: string;
  position: Vec3;
  radius: number;
  width: number;
  steer: boolean;
  drive: boolean;
  /** Affected by the handbrake. */
  handbrake: boolean;
}

export interface CarPhysics {
  type: 'car' | 'bike' | 'bicycle' | 'tracked';
  mass: number;
  /** Kilowatts at the wheels. */
  power: number;
  topSpeedKmh: number;
  /** Forward ratios, first gear first. One entry = electric. */
  gears: readonly number[];
  redlineRpm: number;
  /** Newtons, all wheels. */
  brakeForce: number;
  maxSteerDeg: number;
  /** Friction coefficient; 0.9 = family car, 1.6 = slick tyres. */
  grip: number;
  /** 0 = glued, 1 = slides at every corner. */
  drift: number;
  suspension: { hz: number; damping: number; travel: number };
  /** Newtons of downforce at 100 km/h. */
  downforce: number;
  centreOfMass: Vec3;
}

export interface BoatPhysics {
  type: 'boat';
  mass: number;
  power: number;
  topSpeedKmh: number;
  length: number;
  beam: number;
  draft: number;
  turnRate: number;
  /** 0 = stays level, 1 = lifts and slams. */
  planing: number;
}

export interface PlanePhysics {
  type: 'plane';
  mass: number;
  /** Newtons. */
  thrust: number;
  wingArea: number;
  wingSpan: number;
  stallSpeedKmh: number;
  topSpeedKmh: number;
  /** Radians per second at cruise. */
  pitchRate: number;
  rollRate: number;
  yawRate: number;
  floats: boolean;
}

export interface HelicopterPhysics {
  type: 'helicopter';
  mass: number;
  /** Multiple of weight at full collective. */
  lift: number;
  topSpeedKmh: number;
  agility: number;
}

export interface RailPhysics {
  type: 'rail';
  mass: number;
  topSpeedKmh: number;
  acceleration: number;
  /** Cars coupled behind the lead car, the lead car included. */
  cars: number;
  carLength: number;
}

export type VehiclePhysics = CarPhysics | BoatPhysics | PlanePhysics | HelicopterPhysics | RailPhysics;

export interface SeatDef {
  id: string;
  role: 'driver' | 'passenger';
  position: Vec3;
  /** Where the character stands before getting in. */
  entry: Vec3;
  /** Door node to swing, if any. */
  door?: string;
  pose: 'sit-drive' | 'sit-ride' | 'stand';
}

export interface VehicleSound {
  engine: 'i3' | 'i4' | 'i6' | 'v6' | 'v8' | 'v10' | 'v12' | 'f1' | 'diesel' | 'truck' | 'bus' | 'electric'
    | 'scooter' | 'moto' | 'outboard' | 'marine-diesel' | 'propeller' | 'jet' | 'rotor' | 'tram' | 'train' | 'none';
  horn: 'car' | 'truck' | 'bus' | 'scooter' | 'boat' | 'ferry' | 'tram' | 'train' | 'melody' | 'none';
  siren?: 'police' | 'ambulance' | 'fire';
}

/** `src/content/vehicles/<id>/vehicle.json`: known at start, indexed by the Atlas. */
export interface VehicleManifest {
  id: string;
  /** Parody make and model, never a real trademark. */
  make: string;
  model: string;
  kind: VehicleKind;
  class: VehicleClass;
  description: LocalText;
  /** Lira; 0 = not for sale. */
  price: number;
  /** Share in ambient traffic; 0 = never spawns by itself. */
  traffic: number;
  colors: readonly string[];
  dimensions: { length: number; width: number; height: number };
  tags?: readonly string[];
}

/** `src/content/vehicles/<id>/index.ts`, default export: `{ ...manifest, physics, wheels, ... }`. */
export interface VehicleDef extends VehicleManifest {
  physics: VehiclePhysics;
  wheels: readonly WheelDef[];
  seats: readonly SeatDef[];
  sound: VehicleSound;
  /** Simplified hull; a box from `dimensions` when absent. */
  colliders?: readonly ColliderShape[];
  build(b: ModelBuilderApi, opts: { lod: Lod; seed: number; livery?: string }): void;
}

/** -1..1 or 0..1 inputs, written by the player, the AI or a mission script. */
export interface VehicleControls {
  throttle: number;
  brake: number;
  steer: number;
  handbrake: number;
  /** Aircraft and boats. */
  pitch: number;
  roll: number;
  yaw: number;
  collective: number;
  boost: number;
  horn: boolean;
}

/** `dynamic` = full physics, `kinematic` = moved by its driver AI, `parked` = asleep. */
export type VehicleMode = 'dynamic' | 'kinematic' | 'parked';

export interface Vehicle extends EntityRef {
  readonly kind: 'vehicle';
  readonly def: VehicleDef;
  readonly model: ModelInstance;
  readonly body: RAPIER.RigidBody;
  readonly controls: VehicleControls;
  mode: VehicleMode;
  /** Signed metres per second along the nose. */
  readonly speed: number;
  readonly rpm: number;
  /** -1 reverse, 0 neutral. */
  readonly gear: number;
  /** 0..1000; smokes below 400, burns below 150. */
  health: number;
  engineOn: boolean;
  lights: 'off' | 'low' | 'high';
  siren: boolean;
  locked: boolean;
  readonly occupants: ReadonlyMap<string, EntityRef>;
  readonly driver: EntityRef | null;
  paint(primary: string, secondary?: string): void;
  /** Kinematic placement, used by traffic and by cheats. */
  place(position: Vec3, yaw: number, velocity?: Vec3): void;
  repair(): void;
  explode(): void;
}

export interface VehicleSpawn {
  position: Vec3;
  yaw: number;
  mode?: VehicleMode;
  color?: string;
  livery?: string;
  seed?: number;
  tags?: readonly string[];
}

/** Moves one kind of vehicle. Registered by the car, boat, aircraft and rail modules. */
export interface VehicleController {
  fixedUpdate(dt: number): void;
  update?(dt: number): void;
  readonly speed: number;
  readonly rpm: number;
  readonly gear: number;
  dispose(): void;
}

export interface VehicleService {
  readonly catalogue: ReadonlyMap<string, VehicleManifest>;
  /** Loads the code of one catalogue entry. */
  load(id: string): Promise<VehicleDef>;
  spawn(id: string, at: VehicleSpawn): Promise<Vehicle>;
  despawn(vehicle: Vehicle): void;
  readonly all: ReadonlySet<Vehicle>;
  nearest(x: number, z: number, radius: number, filter?: (v: Vehicle) => boolean): Vehicle | null;
  registerController(kind: VehicleKind, create: (vehicle: Vehicle) => VehicleController): void;
  enter(who: EntityRef, vehicle: Vehicle, seat: string): boolean;
  leave(who: EntityRef): Vec3 | null;
}
