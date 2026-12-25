/** Additions of the `trains` module: the job that builds platforms and tunnels, and what happens to a passenger. */
import type { ModelData } from '../model.ts';

/** A piece of line with what stands beside it. Points are relative to `points[0]`, rail head. */
export interface TrackScene {
  kind: 'platform' | 'hall' | 'tunnel';
  /** x, y, z every few metres. */
  points: Float32Array;
  /** Side of the platform in the direction of the points: 1 = right. */
  side: 1 | -1;
  /** Height of the platform over the rail head and its width. */
  height: number;
  width: number;
  /** The far side of the platform is open: another half of the hall joins there. */
  open: boolean;
  /** Metres to another track inside the same tube, + = right; 0 = none. No wall on that side. */
  twin: number;
  name: string;
  line: string;
  towards: string;
  color: string;
}

declare module '../jobs.ts' {
  interface JobMap {
    'trains/scene': { in: TrackScene; out: ModelData };
  }
}
declare module '../events.ts' {
  interface GameEventMap {
    /** The player stepped into or out of a tram, a train, a ferry. `stop` = where, null between two stops. */
    'transit:boarded': { line: string; stop: string | null };
    'transit:left': { line: string; stop: string | null; metres: number };
    /** The player at the controls stopped at a station. 0..100. */
    'transit:score': { line: string; stop: string; score: number; total: number };
  }
}
