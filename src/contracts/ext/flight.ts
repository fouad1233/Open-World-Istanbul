/**
 * Instruments of the vehicle the player steers in the air. Provided by the `aircraft` module.
 *
 * Model nodes it moves, all optional, pivot on the hinge; several of a kind get a suffix (`prop.1`, `gear.left`):
 * `prop` turns about z · `rotor.main` about y · `rotor.tail` about x · `aileron.l`, `aileron.r`, `elevator`, `flap.l`,
 * `flap.r` about x · `rudder` about y · `gear` folds about x, but only with the tag `retractable`.
 */
import type { Vehicle } from '../vehicles.ts';

export interface FlightReadout {
  /** Metres above sea level and above what is below. */
  altitude: number;
  aboveGround: number;
  /** Metres per second. */
  airspeed: number;
  climb: number;
  /** Compass degrees. */
  heading: number;
  /** Radians, nose up and right wing down positive. */
  pitch: number;
  roll: number;
  /** 0..1 */
  throttle: number;
  stalled: boolean;
  gearDown: boolean;
  /** 0..3 */
  flaps: number;
}

export interface FlightService {
  /** Null when the vehicle is not an aircraft. The object is reused every frame. */
  readout(vehicle: Vehicle): Readonly<FlightReadout> | null;
}

declare module '../kernel.ts' {
  interface GameSettings {
    /** The aircraft levels itself, flies clean turns and hovers when the stick is released. Absent = true. */
    flightAssist?: boolean;
  }
}

declare module '../services.ts' {
  interface ServiceMap { flight: FlightService }
}
