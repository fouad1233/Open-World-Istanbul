import type { Theme } from './palette.ts';
import type { RouteAnswer } from './route.ts';

/** `day/6/12/-3`, see `tileKey`. */
export interface TileRequest { key: string; level: number; x: number; y: number; theme: Theme; /** Lines grow by this on dense screens. */ density: number }

export interface StreetLabel {
  text: string;
  /** Middle of the text. */
  x: number;
  z: number;
  /** Clockwise on the screen with north up, -PI/2..PI/2. */
  angle: number;
  /** 1 = alley ... 6 = motorway. */
  rank: number;
}

export interface StreetHit { name: string; x: number; z: number; neighbourhood: number; points: number }

export interface Questions {
  route: { in: { from: { x: number; z: number }; to: { x: number; z: number }; car: boolean }; out: RouteAnswer | null };
  streets: { in: { text: string; near: { x: number; z: number }; limit: number }; out: StreetHit[] };
  /** Closest point where a car may stop. */
  kerb: { in: { x: number; z: number }; out: { x: number; z: number; yaw: number } | null };
  /** Name of the street at a point. */
  street: { in: { x: number; z: number; reach: number }; out: string | null };
}

export type ToWorker =
  | { type: 'open'; base: string; poiTypes: readonly string[]; /** Tiles that have a file. */ tiles: readonly string[] }
  /** The whole list of what is missing on the screen, most urgent first; it replaces the last list. */
  | { type: 'want'; tiles: TileRequest[] }
  | { type: 'ask'; id: number; kind: keyof Questions; input: Questions[keyof Questions]['in'] };

export type FromWorker =
  | { type: 'ready'; ms: number }
  | { type: 'tile'; key: string; image: ImageBitmap; labels: StreetLabel[]; ms: number }
  | { type: 'answer'; id: number; output: unknown }
  | { type: 'failed'; message: string };
