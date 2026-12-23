/** What the facade kit knows about a building: one description shared by every level of detail. */
import type { BuildingKind, DistrictStyle, FacadeStyle, RoofStyle } from '@contracts';
import type { TextureId } from '../materials/table.ts';

/** Styles with a facade of their own; mosques and churches come from special builders. */
export type WallStyle = Exclude<FacadeStyle, 'mosque' | 'church'>;

/** The row number is written into the GPU data: append, never reorder. */
export const STYLES: readonly WallStyle[] = [
  'apartment', 'estate', 'levantine', 'timber', 'rowhouse', 'yali', 'ottoman', 'office', 'glass-tower', 'informal', 'industrial', 'mall', 'civic', 'villa', 'school',
];

/** What stands in one bay of an upper floor. Three bits each. */
export const BAY = { blank: 0, window: 1, wide: 2, balcony: 3, small: 4, withAc: 5, stair: 6, narrow: 7 } as const;
/** What stands in one bay of the ground floor. Three bits each. */
export const GROUND_BAY = { blank: 0, window: 1, shop: 2, shutter: 3, door: 4, garage: 5, cafe: 6, vent: 7 } as const;

export type Railing = 'none' | 'bars' | 'belly' | 'glass' | 'solid';
export type Projection = 'none' | 'centre' | 'pair' | 'wide';

/** Facts about one building, from a tile (`recordOf`) or from the far city. */
export interface BuildingRecord {
  osm: number;
  kind: BuildingKind;
  /** Sides of the smallest box around the footprint, longer one first. */
  width: number;
  depth: number;
  /** 0 = unknown, as in `TileBuildings`. */
  height: number;
  levels: number;
  estimate: number;
  /** `ROOF_SHAPES` index and height, 0 = unknown. */
  roof: number;
  roofHeight: number;
  wallColor: number;
  roofColor: number;
}

export interface BuildingOverride { height?: number; floors?: number; facade?: FacadeStyle; roof?: RoofStyle; color?: string }

/** District style of every neighbourhood that occurs, by neighbourhood number. */
export type StyleBook = Readonly<Record<number, DistrictStyle>>;

export interface RoofSpec {
  kind: RoofStyle;
  /** Rise per metre; 0 = flat. */
  pitch: number;
  /** Material of `@kit/materials`. */
  mat: string;
  color: number;
  /** Metres the eaves reach over the wall. */
  eaves: number;
}

export interface BuildingSpec {
  /** 32-bit seed from the OSM id; feed it to `roll`. */
  seed: number;
  style: WallStyle;
  /** Set when a special builder makes the whole building. */
  special: 'mosque' | 'church' | 'synagogue' | 'tower' | 'canopy' | null;
  floors: number;
  groundH: number;
  floorH: number;
  /** Top of the walls above the door, without parapet. */
  height: number;
  /** 0 when the roof has eaves. */
  parapet: number;
  roof: RoofSpec;
  /** Colours as 0xRRGGBB. */
  wall: number;
  trim: number;
  joinery: number;
  surface: TextureId;
  /** Wanted width of a window bay. */
  bay: number;
  /** Relief courses between the floors. */
  bands: boolean;
  quoins: boolean;
  /** Metres the ground floor stands back from the footprint on street sides. */
  recess: number;
  projection: Projection;
  projectionDepth: number;
  balconies: Railing;
  /** 0..1 */
  wear: number;
}
