/**
 * Shops: which place on the map is which shop, who owns it, what is sold. Provided by the `shops` module.
 *
 * For whoever paints signs: `ctx.services.tryGet('shops')?.identify(poi)` gives name and colours for every shop of a tile.
 * The answer depends on nothing but the id and the type of the place, so sign, door, panel and map always agree.
 */
import type { CharacterLook } from '../characters.ts';
import type { LocalText, Point3, Vec3 } from '../common.ts';
import type { ItemDef, ShopType } from '../life.ts';
import type { BlipIcon } from '../ui.ts';
import type { VehicleKind } from '../vehicles.ts';
import type { PoiRecord } from '../world.ts';
import type { IconSet } from './inventory.ts';

export type ShopTrade =
  /** Things from a shelf; everything has this unless something else is said. */
  | 'goods'
  /** Changes the look of the player: clothes, shoes, hair. */
  | 'wear'
  | 'vehicles' | 'garage' | 'fuel' | 'hotel' | 'bank';

/** One thing to put on, or one haircut. Colours are offered as swatches and go to `paint`. */
export interface WearOffer {
  id: string;
  name: LocalText;
  price: number;
  icon: string;
  look: { [K in keyof CharacterLook]?: CharacterLook[K] extends infer V | undefined ? (V extends object ? Partial<V> : V) : never };
  /** Part of the look that takes the chosen colour. */
  paint?: 'top' | 'bottom' | 'shoes' | 'hat' | 'hair';
  colors?: readonly string[];
}

/** A seller on the pavement. */
export interface StallPlan {
  /** Props from `@kit/props` this seller stands behind; one of them is drawn. District files that place one get the seller, too. */
  props: readonly string[];
  /** Types of places it likes to stand at, with the chance at each. */
  near: Readonly<Record<string, number>>;
}

export interface ShopIdentity {
  /** Id of the `ShopType`. */
  type: string;
  /** As on the sign. */
  name: string;
  /** `Hasan Usta`, `Ayşe Hanım`. */
  owner: string;
  sign: ShopType['sign'];
}

/** One shop or stall with a door near the player. */
export interface ShopSite extends ShopIdentity {
  id: string;
  /** Handle of the door, or the counter of a stall. */
  position: Vec3;
  /** Way the door looks. */
  yaw: number;
}

export interface ShopService {
  readonly types: ReadonlyMap<string, ShopType>;
  /** Null when the place is no shop. */
  identify(poi: Pick<PoiRecord, 'id' | 'type'>): ShopIdentity | null;
  isOpen(type: string, hour?: number): boolean;
  /** Closest known shop of the loaded tiles. */
  nearest(at: Point3, radius: number, filter?: (site: ShopSite) => boolean): ShopSite | null;
  /** Opens the panel, also from an interior. */
  open(site: ShopSite): void;
  /** Empties the till; the amount goes to the player and the police hear of it. 0 when there is nothing left today. */
  rob(site: ShopSite): number;
}

declare module '../services.ts' {
  interface ServiceMap { shops: ShopService }
}

declare module '../life.ts' {
  interface ShopType {
    /** Share of a map type when several kinds want it; default 1. */
    share?: Readonly<Record<string, number>>;
    /** More first words of the keeper. */
    greetings?: readonly LocalText[];
    /** What the keeper says after a sale. */
    thanks?: readonly LocalText[];
    /** The keeper is a master of a craft: `Hasan Usta` instead of `Hasan Bey`. */
    craft?: boolean;
    trade?: ShopTrade;
    /** 0..1: how far a good haggler gets the price down. Absent = fixed prices. */
    haggle?: number;
    /** Goods that only this kind of shop knows; they join the inventory. */
    goods?: readonly ItemDef[];
    drawings?: IconSet;
    wear?: readonly WearOffer[];
    /** What a dealer sells from the vehicle catalogue. */
    vehicles?: readonly VehicleKind[];
    /** Prop on the pavement for `outdoorSeats`, a table with its chairs. */
    table?: string;
    stall?: StallPlan;
    blip?: BlipIcon;
  }
}

declare module '../events.ts' {
  interface GameEventMap {
    'shop:opened': { shop: ShopSite };
    'shop:bought': { shop: ShopSite; item: string; count: number; price: number };
    'shop:robbed': { shop: ShopSite; amount: number };
  }
}

declare module '../jobs.ts' {
  interface JobMap {
    /** Geometry of a stall or of a table with chairs. */
    'shops/prop': { in: { prop: string; seed: number; lod: 0 | 1 }; out: import('../model.ts').ModelData };
  }
}
