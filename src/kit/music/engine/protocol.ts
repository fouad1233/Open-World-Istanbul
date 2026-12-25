/** Messages between the station player (main thread) and its worker. */
import { SeededRng } from '@core/math/rng.ts';
import type { SpokenLine } from './programme.ts';

export type ToWorker =
  /** `time` = second of the programme to start from. Later `seek`s continue with the same programme. */
  | { type: 'open'; seed: number; sampleRate: number; bank?: string }
  | { type: 'seek'; time: number; run: number }
  | { type: 'more'; run: number }
  /** The recording that starts at this second cannot be played: compose something. */
  | { type: 'lost'; start: number };

export interface ItemInfo {
  start: number;
  seconds: number;
  kind: 'song' | 'jingle' | 'link';
  title: string;
  artist: string;
  /** A recording: `public/music/<file>.mp3`, played by the main thread while the worker sends silence. */
  file?: string;
  lines: SpokenLine[];
}

export interface Chunk {
  type: 'chunk';
  run: number;
  /** Programme second of the first sample. */
  time: number;
  left: Float32Array<ArrayBuffer>;
  right: Float32Array<ArrayBuffer>;
  /** Everything on air during this chunk. */
  item: ItemInfo;
}

/** Where in its programme a station stands when the clock starts: never at the beginning of a song. */
export function programmeOffset(stationId: string, seed: number): number {
  return new SeededRng(`${stationId}:${seed}:offset`).range(15, 900);
}
