/** Jobs of the `shopfronts` module. */
import type { DistrictStyle } from '../content.ts';
import type { ShopType } from '../life.ts';
import type { ColliderShape, ModelSign } from '../model.ts';
import type { TileSource } from '../tile.ts';
import type { SolidArrays } from './buildings.ts';

/** What a worker has to know about one kind of shop. */
export interface ShopCard extends Pick<ShopType, 'id' | 'names' | 'sign' | 'opens' | 'closes'> {
  /** The `shops` module puts tables in front of the mapped ones. */
  terrace: boolean;
}

export interface ShopfrontInput {
  source: TileSource;
  /** Style of every neighbourhood of the tile. */
  styles: Readonly<Record<number, DistrictStyle>>;
  /** `municipality/name` of every neighbourhood of the tile. */
  places: Readonly<Record<number, string>>;
  cards: readonly ShopCard[];
  /** Shops of the map by their number in `TileData.pois`: kind and name as the `shops` service tells them. */
  mapped: ReadonlyArray<{ poi: number; type: string; name: string }>;
}

export type SignText = Pick<ModelSign, 'text' | 'font'>;

/** Distance fields of texts one behind the other; `sizes` holds width and height of each in pixels. */
export interface PaintedTexts { sizes: Uint16Array<ArrayBuffer>; field: Uint8Array<ArrayBuffer> }

export interface FrontLamp { x: number; y: number; z: number; color: string; opens: number; closes: number }

declare module '../jobs.ts' {
  interface JobMap {
    /** One row of numbers per shop front of the tile, see `build/fronts.ts`. */
    'shopfronts/tile': { in: ShopfrontInput; out: { fronts: Float32Array; low: number; high: number } };
    /** Signs, awnings, goods and lamps of one 128 m cell. */
    'shopfronts/cell': {
      in: ShopfrontInput & { cell: number };
      out: { solid: SolidArrays | null; goods: SolidArrays | null; leds: { positions: Float32Array; uvs: Float32Array; indices: Uint32Array } | null; signs: ModelSign[]; lamps: FrontLamp[]; bodies: ColliderShape[]; low: number; high: number };
    };
    /** Paints the texts of signs, see `paint/lettering.ts`. */
    'shopfronts/texts': { in: { texts: SignText[] }; out: PaintedTexts };
    /** Pictures of all shop windows, see `paint/themes.ts`. */
    'shopfronts/windows': { in: { scale: number }; out: { width: number; height: number; layers: number; data: Uint8Array<ArrayBuffer> } };
  }
}
