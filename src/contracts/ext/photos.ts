/** Service of the `photo-mode` module: the camera of the player and the album both the phone and the photo mode show. */
import type { LocalText, Unsubscribe } from '../common.ts';

export interface PhotoRecord {
  id: string;
  /** `Date.now()`. */
  at: number;
  /** PNG with filter, frame and caption. */
  picture: Blob;
  /** Small JPEG for lists. */
  thumb: Blob;
  width: number;
  height: number;
  /** `Galata, Beyoğlu`. */
  place: LocalText;
  /** Time in the game, `18:42`. */
  clock: string;
  landmarks: ReadonlyArray<{ id: string; name: LocalText }>;
  /** 0..100. */
  score: number;
}

export interface PhotoAlbum {
  /** Newest first. */
  list(): Promise<readonly PhotoRecord[]>;
  add(photo: PhotoRecord): Promise<void>;
  remove(id: string): Promise<void>;
  onChange(handler: () => void): Unsubscribe;
}

export interface PhotoService {
  readonly active: boolean;
  /** Freezes the world and gives the player a camera. Does nothing while a menu is open. */
  open(): void;
  close(): void;
  readonly album: PhotoAlbum;
  /** Best score per landmark id; from `GOOD` = 50 points on it counts as collected. */
  readonly best: ReadonlyMap<string, number>;
  /** How many landmarks can be collected. */
  readonly targets: number;
}

declare module '../services.ts' {
  interface ServiceMap { photos: PhotoService }
}
