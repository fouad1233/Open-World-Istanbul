/** Instruments of the vehicle the player steers in the air or on the water. Provided by the `aircraft` and `boats` modules. */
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

declare module '../services.ts' {
  interface ServiceMap { flight: FlightService }
}
