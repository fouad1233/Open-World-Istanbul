/** Additions of the `loading` module: one cover for every wait. */
import type { LatLon, LocalText } from '../common.ts';

export interface LoadingOptions {
  /** `Galata`, `Saved game`; absent = a neutral line. */
  title?: LocalText;
  /** Draws the way on the map of the city. */
  from?: LatLon;
  to?: LatLon;
  /** 0..1, polled; absent = estimated from the elapsed time. */
  progress?(): number;
}

export interface LoadingService {
  /**
   * Covers the picture until `work` settles and passes its result or error on:
   * `await loading.during(player.teleport(at), { title, to })`.
   */
  during<T>(work: Promise<T>, opts?: LoadingOptions): Promise<T>;
  readonly visible: boolean;
}

declare module '../services.ts' {
  interface ServiceMap { loading: LoadingService }
}
