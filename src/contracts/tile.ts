/**
 * What a map tile contains after decoding, and how a module draws a layer of it.
 * The file format and every column are described in docs/world-format.md.
 *
 * All positions are tile-local metres: x to the east and z to the south of the tile's north-west corner.
 * Heights are absolute, sea level = 0. Add `tile.x` / `tile.z` to get world coordinates.
 */
import type { Group } from 'three/webgpu';
import type { DistrictStyle, FacadeStyle, RoofStyle } from './content.ts';
import type { PoiRecord, RoadClass, SurfaceType, TileKey, TileLevel } from './world.ts';
import type { Unsubscribe } from './common.ts';

/** One row of `worlds/ground.json`; the raster stores the row number. */
export interface GroundDef {
  id: GroundId;
  /** What tyres and shoes feel. */
  surface: SurfaceType;
  /** Material of `@kit/materials`. */
  mat: string;
  /** Average colour seen from far away and on the map. */
  color: string;
  /** 0 = nobody walks here, 1 = made for walking. */
  walk: number;
  drive: boolean;
  /** Metres above the terrain, with a kerb. */
  raised?: number;
  /** 0..1 tree cover. */
  trees?: number;
}

export type GroundId =
  | 'yard' | 'building' | 'road' | 'road-cobble' | 'sidewalk' | 'island' | 'plaza' | 'path' | 'track' | 'parking' | 'steps'
  | 'grass' | 'park' | 'garden' | 'forest' | 'scrub' | 'cemetery' | 'farmland' | 'sand' | 'rock' | 'dirt' | 'pitch-grass'
  | 'pitch-hard' | 'playground' | 'rail' | 'tram' | 'runway' | 'apron' | 'pier' | 'quay' | 'industrial' | 'water' | 'sea' | 'grove';

/** Rings of many polygons in flat arrays. Ring r owns vertices `ringStart[r]` to `ringStart[r + 1]`; rings are not closed. */
export interface PolygonSet {
  count: number;
  /** count + 1 entries: polygon p owns rings `polyStart[p]` to `polyStart[p + 1]`, the first one is the outline. */
  polyStart: Uint32Array;
  ringStart: Uint32Array;
  /** x, z pairs. Outlines run counter-clockwise on a map with north up, holes clockwise. */
  xz: Float32Array;
}

export interface LineSet {
  count: number;
  /** count + 1 entries into the vertices. */
  start: Uint32Array;
  /** x, z pairs. */
  xz: Float32Array;
}

export type BuildingKind =
  | 'yes' | 'apartments' | 'house' | 'residential' | 'office' | 'commercial' | 'retail' | 'industrial' | 'warehouse' | 'school'
  | 'university' | 'hospital' | 'hotel' | 'public' | 'mosque' | 'church' | 'synagogue' | 'train_station' | 'transportation' | 'stadium'
  | 'garage' | 'roof' | 'greenhouse' | 'shed' | 'historic' | 'ruins' | 'tower' | 'military' | 'terminal' | 'hangar' | 'construction';

/** Column store: value i of every array belongs to building i. Polygons as in `PolygonSet`. */
export interface TileBuildings extends PolygonSet {
  /** OpenStreetMap id; negative = relation. `osmKey(id)` gives `w123` or `r123`. */
  osm: Float64Array;
  /** Lowest ground under the footprint: walls reach down to here. */
  yBase: Float32Array;
  /** Ground at the entrance; heights are measured from here. */
  yDoor: Float32Array;
  /** Metres to the top of the walls from the map; 0 = unknown. */
  height: Float32Array;
  /** Floors from the map; 0 = unknown. */
  levels: Uint8Array;
  /** Height estimated from the surface model and the neighbours; always set. */
  estimate: Float32Array;
  /** Parts can float: lower end above `yDoor`. */
  minHeight: Float32Array;
  /** Index into `BUILDING_KINDS` (`@kit/world`, like all tables below). */
  kind: Uint8Array;
  /** Index into `ROOF_SHAPES`; 0 = unknown. */
  roof: Uint8Array;
  roofHeight: Float32Array;
  /** 0xRRGGBB + 0x1000000 when the map has a colour, else 0. */
  wallColor: Uint32Array;
  roofColor: Uint32Array;
  /** Index into `WorldIndex.neighbourhoods`. */
  neighbourhood: Uint16Array;
  /** `EDGE` flags (`@kit/world`) of the edge that starts at each vertex and runs to the next one of its ring. */
  edges: Uint8Array;
  /** Index into `TileData.names`, -1 = no name. */
  name: Int32Array;
}

/** Ground areas with crisp edges, drawn over the terrain near the player. They never overlap. */
export interface TileSurfaces extends PolygonSet {
  /** Index into `worlds/ground.json`. */
  ground: Uint8Array;
}

export type MarkKind = 'lane' | 'centre' | 'centre-dashed' | 'edge' | 'stop' | 'zebra' | 'parking' | 'arrow-ahead' | 'arrow-left' | 'arrow-right' | 'tram-rail';

/** Paint on the road. A zebra is the line a pedestrian walks, `width` = how wide the crossing is. */
export interface TileMarks extends LineSet {
  /** Index into `MARK_KINDS`. */
  kind: Uint8Array;
  width: Float32Array;
}

/** A surface above the terrain: bridge, viaduct, footbridge, or the lid over an underpass. */
export interface TileDeck {
  kind: 'bridge' | 'footbridge' | 'lid' | 'pier';
  /** Bridge id for landmark builders and the Atlas: OSM way id. */
  osm: number;
  ground: number;
  thickness: number;
  /** Top surface, x y z triples. */
  positions: Float32Array;
  indices: Uint32Array;
  /** Vertex index pairs of outer edges that need a parapet, outside on the right. */
  parapets: Uint32Array;
  /** Supports: x, z, y of the top, yaw, width across. Five numbers each. */
  piers: Float32Array;
}

export interface TileRails extends LineSet {
  /** Height of the rail bed for every vertex. */
  y: Float32Array;
  /** Index into `RAIL_KINDS`. */
  kind: Uint8Array;
  /** 1 = bridge, 2 = tunnel. */
  flags: Uint8Array;
}

export type TreeKind = 'generic' | 'plane' | 'cypress' | 'pine' | 'judas' | 'linden' | 'palm' | 'olive' | 'stone-pine' | 'avenue-plane' | 'cedar' | 'old-pine';

export interface TileTrees {
  count: number;
  xz: Float32Array;
  /** Index into `TREE_KINDS`. */
  kind: Uint8Array;
  height: Float32Array;
}

export type BarrierKind = 'wall' | 'fence' | 'city-wall' | 'retaining' | 'hedge' | 'guard-rail' | 'railing';

export interface TileBarriers extends LineSet {
  /** Index into `BARRIER_KINDS`. */
  kind: Uint8Array;
  height: Float32Array;
}

export interface TilePoi extends PoiRecord {
  /** Building it belongs to, index into `TileBuildings`; -1 = free-standing. */
  building: number;
}

export interface TileData {
  readonly key: TileKey;
  readonly tx: number;
  readonly tz: number;
  /** World position of the north-west corner. */
  readonly x: number;
  readonly z: number;
  /**
   * 131 x 131 terrain heights on the 4 m grid, with one extra row and column on every side so normals
   * match across tiles. Node (i, j), i to the east and j to the south, is at `(j + 1) * 131 + i + 1`.
   */
  readonly heights: Float32Array;
  /** 512 x 512 cells of 1 m, row by row from the north-west: row numbers of `worlds/ground.json`. */
  readonly ground: Uint8Array;
  readonly buildings: TileBuildings;
  readonly surfaces: TileSurfaces;
  readonly marks: TileMarks;
  readonly decks: readonly TileDeck[];
  readonly rails: TileRails;
  readonly trees: TileTrees;
  readonly barriers: TileBarriers;
  readonly pois: readonly TilePoi[];
  /** Ponds and lakes: polygons with their water level. */
  readonly ponds: PolygonSet & { level: Float32Array };
  readonly names: readonly string[];
  /** Areas whose streets are laid or painted in their own way. */
  readonly paving?: readonly LocalGround[];
}

/** Terrain correction in world metres, prepared from district manifests; averages are already resolved. */
export interface LocalPatch {
  polygon?: ReadonlyArray<readonly [number, number]>;
  /** x, z, radius. */
  circle?: readonly [number, number, number];
  y: number;
  blend: number;
}

export interface LocalClear {
  osm?: readonly string[];
  polygon?: ReadonlyArray<readonly [number, number]>;
  circle?: readonly [number, number, number];
  what: ReadonlyArray<'buildings' | 'trees' | 'props' | 'roads' | 'surfaces'>;
}

/** `GroundPatch` in world metres; kinds are row numbers of `worlds/ground.json`. */
export interface LocalGround {
  polygon: ReadonlyArray<readonly [number, number]>;
  change: ReadonlyArray<readonly [from: number, to: number]>;
  pavers: boolean;
  kerbs: boolean;
}

/** A tree of a `TreeRow`: world metres, index into `TREE_KINDS`, metres to the tip. */
export type LocalTree = readonly [x: number, z: number, kind: number, height: number];

/**
 * Everything a worker needs to rebuild `TileData`. Structured-clone it into a job and call
 * `openTile(source)` from `@kit/world`; patches and clear zones are applied there, the result is cached.
 */
export interface TileSource {
  key: TileKey;
  tx: number;
  tz: number;
  /** The compressed `.owt` file. */
  bytes: ArrayBuffer;
  poiTypes: readonly string[];
  patches: readonly LocalPatch[];
  clears: readonly LocalClear[];
  grounds?: readonly LocalGround[];
  /** Trees planted by districts. */
  planted?: readonly LocalTree[];
  /** District of every neighbourhood that occurs in the tile. */
  districts: Readonly<Record<number, { id: string; style: DistrictStyle }>>;
  /** Hand-made corrections by OSM key. */
  overrides: Readonly<Record<string, { height?: number; floors?: number; facade?: FacadeStyle; roof?: RoofStyle; color?: string }>>;
}

/** What a layer gets when a tile comes into view. */
export interface TileView {
  readonly key: TileKey;
  readonly level: Exclude<TileLevel, 'far'>;
  readonly data: TileData;
  readonly source: TileSource;
  /** Placed at the tile corner and already in the scene: add tile-local objects here. */
  readonly group: Group;
  /** Aborted when the tile leaves before `build` has finished. */
  readonly signal: AbortSignal;
  /** Called when the tile leaves this level. Free geometry, colliders and registrations here. */
  onDispose(fn: Unsubscribe): void;
}

/**
 * One visible or physical aspect of the map, drawn tile by tile: terrain, buildings, trees, shop signs...
 * A module registers it with `world.addLayer`. Layers do not know each other.
 */
export interface TileLayer {
  id: string;
  levels: ReadonlyArray<Exclude<TileLevel, 'far'>>;
  /** Lower first. Terrain 0, roads 10, buildings 20, landmarks 30, plants 40, props 50, life 60. */
  order: number;
  /** The tile counts as ready (loading screen, teleport) only when required layers are built. */
  required?: boolean;
  build(tile: TileView): void | Promise<void>;
}

/** `index.json` of a built world. */
export interface WorldIndex {
  version: number;
  id: string;
  built: string;
  tiles: Readonly<Record<TileKey, { bytes: number; buildings: number; land: number; top: number }>>;
  /** Neighbourhoods; the raster and the buildings store the position in this list. Entry 0 = open water. */
  neighbourhoods: ReadonlyArray<{ municipality: string; name: string }>;
  poiTypes: readonly string[];
  attribution: string;
}

/** The whole city in one coarse picture, for the skyline, the big map and queries outside loaded tiles. */
export interface FarData {
  /** Terrain nodes every `cell` metres from the north-west corner of the world. */
  heights: { cell: number; width: number; height: number; x: number; z: number; data: Float32Array };
  ground: { cell: number; width: number; height: number; x: number; z: number; data: Uint8Array };
  neighbourhood: { cell: number; width: number; height: number; x: number; z: number; data: Uint16Array };
  /** Oriented boxes sorted by tile; tile t of `tiles` owns boxes `start[t]` to `start[t + 1]`. World metres. */
  buildings: {
    count: number;
    tiles: readonly TileKey[];
    start: Uint32Array;
    xz: Float32Array;
    yaw: Float32Array;
    width: Float32Array;
    depth: Float32Array;
    /** Lowest ground. */
    y: Float32Array;
    /** Known height or estimate, from `y`. */
    height: Float32Array;
    kind: Uint8Array;
    neighbourhood: Uint16Array;
    osm: Float64Array;
  };
}
