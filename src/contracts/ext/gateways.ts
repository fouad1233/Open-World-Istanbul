/** Streets that run through houses: `gateways.json` of a built world, written by `tools/geo/gateways.ts` (docs/world-format.md). */
import type { TileKey } from '../world.ts';

/** One street through a house. Tile-local metres. */
export interface StreetGate {
  /** Ground inside the house, x, z pairs: outlines that run like footprints. */
  readonly area: ReadonlyArray<readonly number[]>;
  /** Side walls, and the end wall where the street stops inside: ax, az, bx, bz. The passage lies on the outer side, as the street does with other walls. */
  readonly walls: readonly number[];
  /** Middle of the street, x, z pairs. */
  readonly line: readonly number[];
}

export interface StreetHouse {
  /** As in `TileBuildings.osm`. */
  readonly osm: number;
  /** Footprint that takes the place of the one in the tile: x, z, `EDGE` flags for every corner, outline first. */
  readonly rings: ReadonlyArray<readonly number[]>;
  /** Empty when the house only stands back from the street. */
  readonly gates: readonly StreetGate[];
}

export interface TileOpenings {
  readonly houses: readonly StreetHouse[];
  /** Houses that would be nothing but gateway. */
  readonly out: readonly number[];
  /** Paving where the houses stood: row number of `worlds/ground.json`, then x, z pairs. */
  readonly lay: ReadonlyArray<readonly number[]>;
  /** Lids (OSM way) over streets on the level that carry no other way: arches of an aqueduct, gates of a city wall, passages through houses. */
  readonly lids: readonly number[];
}

export interface GatewayFile {
  readonly v: 1;
  /** `stampOf` the map it was made from. */
  readonly map: string;
  readonly tiles: Readonly<Record<TileKey, TileOpenings>>;
}

/** A gate of `TileData`, `building` = index into `TileBuildings`. */
export interface TileGate extends StreetGate { readonly building: number }

declare module '../tile.ts' {
  interface TileSource { readonly openings?: TileOpenings }
  interface TileData { readonly gates?: readonly TileGate[] }
}
