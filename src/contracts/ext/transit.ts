/** Timetabled movers the player can walk onto: ferries, trams, trains, cable cars. Provided by `trains` and `ferries`. */
import type { EntityRef } from '../entities.ts';
import type { LocalText, Vec3 } from '../common.ts';
import type { Vehicle } from '../vehicles.ts';

export interface TransitStop {
  id: string;
  name: LocalText;
  /** `ferry`, `tram`, `metro`, `rail`, `funicular`, `cable-car`, `bus`. */
  kind: string;
  line: string;
  position: Vec3;
}

export interface TransitArrival {
  line: string;
  destination: LocalText;
  /** Seconds of game time. */
  in: number;
  vehicle: Vehicle | null;
}

export interface TransitProvider {
  readonly stops: readonly TransitStop[];
  arrivals(stop: string, count?: number): readonly TransitArrival[];
  /** The vehicle this entity stands on or sits in, if it belongs to this provider. */
  carrying(who: EntityRef): Vehicle | null;
}

export interface TransitService {
  register(provider: TransitProvider): void;
  /** All stops of all providers. */
  readonly stops: readonly TransitStop[];
  arrivals(stop: string, count?: number): readonly TransitArrival[];
  carrying(who: EntityRef): Vehicle | null;
}

declare module '../services.ts' {
  interface ServiceMap { transit: TransitService }
}
