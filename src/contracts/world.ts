/** The map: one global metric frame for the whole city, cut into 512 m tiles that stream in and out. */
import type { LatLon, LocalText, Point3, Unsubscribe, Vec2, Vec3 } from './common.ts';
import type { DistrictManifest } from './content.ts';
import type { FarData, GroundDef, TileData, TileLayer, WorldIndex } from './tile.ts';

/** `"tx_tz"`; tile (tx, tz) covers x in [tx*512, tx*512+512) and z in [tz*512, tz*512+512). */
export type TileKey = `${number}_${number}`;

/** What tyres and shoes feel. The finer `GroundDef.id` says what the place is. */
export type SurfaceType = 'asphalt' | 'cobble' | 'concrete' | 'grass' | 'sand' | 'dirt' | 'rock' | 'rail' | 'wood' | 'metal' | 'water';

/** World pack description, `worlds/<id>/world.json`. A second city is a second pack. */
export interface WorldPack {
  id: string;
  name: LocalText;
  /** Local (0, 0, 0). x = east, y = up, z = south. */
  origin: LatLon;
  metresPerDegree: { lat: number; lon: number };
  tileSize: number;
  /** Terrain cells per tile side. */
  terrainCells: number;
  bounds: { west: number; south: number; east: number; north: number };
  spawn: { at: LatLon; headingDeg: number };
}

export type TileLevel = 'near' | 'mid' | 'far';

export interface WorldService {
  readonly pack: WorldPack;
  readonly index: WorldIndex;
  readonly far: FarData;
  /** Draws or simulates one aspect of every tile. Register in `init`. */
  addLayer(layer: TileLayer): Unsubscribe;
  /** Loaded tile, near or mid. */
  tile(key: TileKey): TileData | undefined;
  /** What the ground is: road, sidewalk, park... 1 m precision in loaded tiles, 8 m elsewhere. */
  groundAt(x: number, z: number): GroundDef;
  toLocal(latLon: LatLon): { x: number; z: number };
  toLatLon(x: number, z: number): LatLon;

  /** Terrain height, roads and quays included. Works everywhere: coarse data where no tile is loaded. */
  groundHeight(x: number, z: number): number;
  /** Highest walkable surface not above `yMax`: terrain, bridge decks, piers. */
  surfaceHeight(x: number, z: number, yMax?: number): number;
  groundNormal(x: number, z: number, out?: Point3): Point3;
  /** True over sea, lakes and the Golden Horn. Sea level is y = 0. */
  isWater(x: number, z: number): boolean;
  /** Bed depth below y = 0, 0 on land. */
  waterDepth(x: number, z: number): number;
  surfaceType(x: number, z: number): SurfaceType;
  /** True inside a building footprint of a loaded tile. */
  isInsideBuilding(x: number, z: number): boolean;

  districtAt(x: number, z: number): DistrictManifest | null;
  readonly districts: ReadonlyMap<string, DistrictManifest>;

  /** The point the streaming rings follow; the player by default. */
  setFocus(source: () => Point3): void;
  tileLevel(key: TileKey): TileLevel;
  isReady(x: number, z: number, radius: number): boolean;
  /** Resolves when tiles around the point are `near` and their colliders exist. Use before teleporting. */
  prepare(x: number, z: number, radius?: number): Promise<void>;
  poisNear(x: number, z: number, radius: number, types?: readonly string[]): readonly PoiRecord[];
}

/** A place from the map: shop, restaurant, bus stop, traffic light, bench... */
export interface PoiRecord {
  id: number;
  /** `shop.bakery`, `amenity.cafe`, `highway.bus_stop`: OSM key and value. */
  type: string;
  x: number;
  z: number;
  /** Outward direction of the nearest facade, or of the street. */
  yaw: number;
  name?: string;
}

/* ---------------------------------------------------------------- roads */

export type RoadClass =
  | 'motorway' | 'trunk' | 'primary' | 'secondary' | 'tertiary' | 'residential' | 'service'
  | 'living' | 'pedestrian' | 'footway' | 'steps' | 'cycleway' | 'track' | 'busway';

/** One directed or two-way stretch between two junctions. */
export interface RoadEdge {
  id: number;
  from: number;
  to: number;
  class: RoadClass;
  name: string;
  length: number;
  /** Carriageway width. */
  width: number;
  lanesForward: number;
  /** 0 on one-way roads. */
  lanesBackward: number;
  speedLimit: number;
  bridge: boolean;
  tunnel: boolean;
  /** Centreline, driven surface height included. */
  points: ReadonlyArray<Vec3>;
}

export interface LanePosition {
  edge: number;
  /** +1 travels from -> to, -1 the other way. */
  direction: 1 | -1;
  /** 0 = lane next to the centreline. */
  lane: number;
  /** Metres travelled along the edge in `direction`. */
  s: number;
}

export interface LaneSample {
  x: number;
  y: number;
  z: number;
  yaw: number;
}

export interface RoadHit {
  edge: RoadEdge;
  /** Closest point on the centreline. */
  point: Vec3;
  distance: number;
  lane: LanePosition;
}

export interface RouteOptions {
  mode?: 'car' | 'foot';
  avoid?: ReadonlySet<number>;
}

export interface Route {
  edges: ReadonlyArray<{ edge: number; direction: 1 | -1 }>;
  length: number;
  /** Polyline for the map and for route guidance. */
  points: ReadonlyArray<Vec3>;
}

export interface RoadGraphService {
  edge(id: number): RoadEdge;
  edgeCount: number;
  /** Edge ids that leave a junction, with the direction of travel. */
  exits(node: number): ReadonlyArray<{ edge: number; direction: 1 | -1 }>;
  nodePosition(node: number): Vec3;
  /** Traffic drives on the right. */
  sample(lane: LanePosition, out?: LaneSample): LaneSample;
  nearest(x: number, z: number, opts?: { mode?: 'car' | 'foot'; maxDistance?: number; y?: number }): RoadHit | null;
  edgesNear(x: number, z: number, radius: number): readonly number[];
  route(from: Vec2, to: Vec2, opts?: RouteOptions): Route | null;
  /** State of the light a driver on this edge faces at its far end; `none` without a signal. */
  signal(edge: number, direction: 1 | -1): 'green' | 'yellow' | 'red' | 'none';
}

/* ---------------------------------------------------------------- rails */

export type RailKind = 'rail' | 'tram' | 'nostalgic-tram' | 'metro' | 'funicular' | 'cable-car';

export interface RailLine {
  id: string;
  name: LocalText;
  kind: RailKind;
  color: string;
  points: ReadonlyArray<Vec3>;
  length: number;
  loop: boolean;
  stations: ReadonlyArray<{ name: string; s: number }>;
}

export interface RailService {
  readonly lines: ReadonlyMap<string, RailLine>;
  sample(line: string, s: number, out?: LaneSample & { pitch?: number }): LaneSample & { pitch?: number };
  nearestStation(x: number, z: number): { line: string; station: string; distance: number } | null;
}
