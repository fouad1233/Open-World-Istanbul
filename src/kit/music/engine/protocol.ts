/** Messages between the station player (main thread) and its worker. */
import type { SpokenLine } from './programme.ts';

export type ToWorker =
  /** `time` = second of the programme to start from. Later `seek`s continue with the same programme. */
  | { type: 'open'; seed: number; sampleRate: number }
  | { type: 'seek'; time: number; run: number }
  | { type: 'more'; run: number };

export interface ItemInfo {
  start: number;
  seconds: number;
  kind: 'song' | 'jingle' | 'link';
  title: string;
  artist: string;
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
