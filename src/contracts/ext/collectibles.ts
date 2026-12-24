/** Beads, views and cassettes hidden in the city. Provided by the `collectibles` module. */
import type { LocalText, Point3 } from '../common.ts';

export type CollectibleKind = 'bead' | 'photo' | 'cassette';

export interface Collectible {
  id: string;
  kind: CollectibleKind;
  position: Point3;
  hint: LocalText;
}

export interface CollectibleService {
  found(kind: CollectibleKind): number;
  total(kind: CollectibleKind): number;
  has(id: string): boolean;
  readonly all: readonly Collectible[];
  /** Marks the nearest unknown one on the map for money. Null = nothing left or no money. */
  buyHint(kind: CollectibleKind): Collectible | null;
}

declare module '../services.ts' {
  interface ServiceMap { collectibles: CollectibleService }
}
