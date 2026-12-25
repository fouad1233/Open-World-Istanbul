/** What the `city-events` module tells the others. */
import type { Vec3 } from '../common.ts';

declare module '../events.ts' {
  interface GameEventMap {
    /** A street scene began or was cleared away. */
    'city:scene': { id: string; at: Vec3; state: 'start' | 'end' };
    /** A power cut around `at`: whoever draws lamps and windows may darken them for `seconds`. */
    'city:power': { at: Vec3; radius: number; seconds: number };
  }
}
