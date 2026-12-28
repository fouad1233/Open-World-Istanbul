/**
 * Getting on and off what runs by a timetable. The provider knows the doors, the platform and the moment; the `player` module asks it
 * when somebody presses the key for getting in or out, and walks the body along the corners.
 */
import type { EntityRef } from '../entities.ts';
import type { LocalText } from '../common.ts';
import type { SpotPlace } from './spots.ts';
import type { ActionId } from '../player.ts';

export interface TransitPassage {
  /** What the key will do: `Tramvaya bin`. */
  readonly label: LocalText;
  /** Quieter second line: where it goes. */
  readonly detail?: LocalText;
  /** Aboard (true) or ashore. */
  readonly into: boolean;
  /** Metres from the person to the door. */
  readonly distance: number;
  /** Why not now; null = go. */
  readonly refusal: LocalText | null;
  /** The way: where the person stands, in front of the door, inside, the place. At least two. */
  readonly corners: number;
  /** Corner `i` in the world of this moment; those on the deck ride with it. */
  corner(i: number, out: SpotPlace): SpotPlace;
  /** Call in every fixed step while somebody is on the way: the carrier waits. False = the doors are not open yet. */
  keep(): boolean;
}

export type Traveller = EntityRef & { readonly carrier?: EntityRef | null };

declare module './transit.ts' {
  interface TransitProvider {
    /** The way on or off from here, or null when there is nothing to board within reach. */
    passage?(who: Traveller): TransitPassage | null;
  }
  interface TransitService {
    /** The nearest one of all providers. */
    passage?(who: Traveller): TransitPassage | null;
  }
}

declare module '../life.ts' {
  interface Interactable {
    /** Another key than `interact`, for things that a module handles by itself: the prompt only shows it, and on a touch screen presses it. */
    key?: ActionId;
  }
}
