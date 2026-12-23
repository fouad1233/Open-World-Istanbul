/**
 * Somebody else drives: ambient traffic, taxis the player rides in, police in pursuit, race opponents, getaway cars.
 * Works for cars and bikes on the road graph and for boats on open water. Provided by the `traffic` module.
 */
import type { EntityRef } from '../entities.ts';
import type { Vehicle } from '../vehicles.ts';
import type { Vec3 } from '../common.ts';

/** `calm` keeps every rule, `normal` is an Istanbul driver, `chase` and `race` ignore lights and use the whole road. */
export type DrivingStyle = 'calm' | 'normal' | 'hurried' | 'race' | 'chase' | 'flee';

export interface DriverTask {
  /** Drive there by road and stop. */
  to?: Vec3;
  /** Stay behind it; with `chase` try to stop it. */
  follow?: EntityRef;
  /** Exact line for races and scripted scenes, world metres. */
  path?: readonly Vec3[];
  /** Repeat `path` for ever. */
  loop?: boolean;
  style?: DrivingStyle;
  /** Metres per second. */
  topSpeed?: number;
  /** No target at all: wander with the traffic. */
}

export interface DriverHandle {
  readonly vehicle: Vehicle;
  readonly state: 'driving' | 'arrived' | 'stuck' | 'stopped';
  /** Metres left on the route, Infinity while wandering or following. */
  readonly remaining: number;
  setTask(task: DriverTask): void;
  /** Lets go of the controls; the vehicle stays where it is. */
  release(): void;
}

export interface DriverService {
  /** Puts a person at the wheel unless somebody sits there and takes over the controls. */
  drive(vehicle: Vehicle, task: DriverTask, opts?: { archetype?: string }): DriverHandle;
  driverOf(vehicle: Vehicle): DriverHandle | null;
}

declare module '../services.ts' {
  interface ServiceMap { drivers: DriverService }
}
