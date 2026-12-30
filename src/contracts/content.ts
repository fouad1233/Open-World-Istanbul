/**
 * Pieces of Istanbul. A district is a folder with a `district.json` (data: loaded at start, indexed by the
 * Atlas) and landmark builders (code: loaded when the player comes near).
 */
import type { LatLon, LocalText, Vec3, Weighted } from './common.ts';
import type { ColliderShape, Lod } from './model.ts';
import type { ModelBuilderApi } from './builder.ts';
import type { GameContext } from './kernel.ts';
import type { GroundId, TreeKind } from './tile.ts';
import type { RailKind } from './world.ts';

export type FacadeStyle =
  /** 1950-90 plastered concrete flats with balconies: most of the city. */
  | 'apartment'
  /** New flats with French balconies and cladding. */
  | 'estate'
  /** 1880-1930 stone and stucco: Beyoğlu, Galata, Şişli. */
  | 'levantine'
  /** Painted timber with bay windows: Kuzguncuk, Zeyrek, islands. */
  | 'timber'
  /** Narrow coloured masonry row houses with bay windows: Balat, Fener. */
  | 'rowhouse'
  /** Waterside mansions. */
  | 'yali'
  /** Ottoman stone and brick: hans, baths, medreses. */
  | 'ottoman'
  | 'office' | 'glass-tower' | 'informal' | 'industrial' | 'mall' | 'civic' | 'villa' | 'school' | 'mosque' | 'church';

/** Hipped and gabled roofs are tiled. */
export type RoofStyle = 'flat' | 'hipped' | 'gabled' | 'metal' | 'dome' | 'garden';

export interface DistrictStyle {
  facades: Weighted<FacadeStyle>;
  /** Plaster and paint colours, `#rrggbb`. */
  palette: readonly string[];
  roofs: Weighted<RoofStyle>;
  /** Used where the map has no height. */
  floors: { min: number; max: number; typical: number };
  /** 0..1 share of street-facing ground floors that are shops. */
  shopfronts: number;
  /** Residential street surface. */
  streets: 'asphalt' | 'cobble' | 'mixed';
  /** 0 = freshly painted, 1 = crumbling. */
  wear: number;
  /** 0..1 street trees. */
  greenery: number;
}

export interface DistrictLife {
  /** 1 = average street. */
  pedestrians: number;
  traffic: number;
  parkedCars: number;
  /** Character archetype weights on top of the city-wide mix. */
  people: Weighted;
  /** Vehicle id or class weights on top of the city-wide mix. */
  vehicles: Weighted;
  animals: { cats?: number; dogs?: number; gulls?: number; pigeons?: number };
}

/** Where somebody does something: a fisherman on the bridge, a tea seller, a street musician. */
export interface NpcSpot {
  archetype: string;
  activity: string;
  at: LatLon;
  headingDeg: number;
  /** Metres above the ground when not standing on it. */
  y?: number;
  /** Hours of the day, default always. */
  hours?: readonly [number, number];
  chance?: number;
}

export interface PropSpot {
  /** Id from `@kit/props`. */
  prop: string;
  at: LatLon;
  headingDeg?: number;
  y?: number;
  scale?: number;
  /** Repeats the prop along a line. */
  row?: { count: number; spacing: number };
}

export interface VehicleSpot {
  vehicle: string;
  at: LatLon;
  headingDeg: number;
  y?: number;
  chance?: number;
  color?: string;
}

export interface DistrictPlace {
  id: string;
  name: LocalText;
  type: 'shop' | 'food' | 'cafe' | 'viewpoint' | 'home' | 'garage' | 'dealer' | 'hospital' | 'police' | 'station' | 'pier' | 'airport' | 'marina' | 'museum' | 'job' | 'race' | 'stadium' | 'park' | 'square' | 'monument';
  at: LatLon;
  /** Shop type id for `shop`, `food` and `cafe`. */
  shop?: string;
  /** Interior reached through this door. */
  interior?: string;
  headingDeg?: number;
}

/** Terrain correction under a building or a square. */
export interface TerrainPatch {
  shape: { circle: LatLon; radius: number } | { polygon: readonly LatLon[] };
  /** Metres above sea level, or the average inside the shape. */
  y: number | 'average';
  /** Metres to blend back into the slope. */
  blend: number;
}

/** Ground that the map does not know or has wrong, inside an outline. Later entries win. */
export interface GroundPatch {
  polygon: readonly LatLon[];
  /** Kind on the map -> kind in the game; what is not listed stays. The map calls everything `yard` that it does not describe. */
  change?: Partial<Record<GroundId, GroundId>>;
  /** Streets of stone, walks and paths are laid with grey interlocking pavers. */
  pavers?: boolean;
  /** Paint of the kerbs, a stone of each in turn. Roads that end at growing ground get a kerb as well. */
  kerbs?: 'yellow-white';
}

/** Trees that the map does not know: one every `spacing` metres along a line, or each at its own place. */
export interface TreeRow {
  kind: TreeKind;
  line?: readonly LatLon[];
  spacing?: number;
  at?: readonly LatLon[];
  /** Metres to the tip; every tree is up to a tenth taller or lower. */
  height: number;
}

/** Map objects that a landmark replaces. */
export interface ClearZone {
  /** OpenStreetMap ids of building footprints: `w123456`, `r987`. Preferred: exact. */
  osm?: readonly string[];
  circle?: { at: LatLon; radius: number };
  polygon?: readonly LatLon[];
  /** Default: buildings only. */
  what?: ReadonlyArray<'buildings' | 'trees' | 'props' | 'roads' | 'surfaces'>;
}

export interface LandmarkEntry {
  id: string;
  name: LocalText;
  kind: 'mosque' | 'church' | 'synagogue' | 'palace' | 'tower' | 'fortress' | 'wall' | 'bridge' | 'square' | 'monument' | 'museum' | 'station' | 'pier' | 'stadium' | 'skyscraper' | 'bazaar' | 'house' | 'school' | 'hotel' | 'park' | 'fountain' | 'airport' | 'ruin' | 'other';
  /** Path inside the district folder, without extension: `landmarks/galata-kulesi`. */
  file: string;
  at: LatLon;
  /** Compass direction the front (-Z) looks to: 0 = north, 90 = east. */
  headingDeg: number;
  /** Metres to the highest point. */
  height: number;
  /** Horizontal radius of the whole model, for streaming. */
  radius: number;
  /** Base height: default is the lowest ground under the model. */
  y?: number;
  clear?: ClearZone;
  terrain?: readonly TerrainPatch[];
  /** Two sentences for the in-game guide. */
  about?: LocalText;
}

export interface DistrictManifest {
  id: string;
  name: LocalText;
  /** One of the 39 municipalities (ilçe), as written on the map: `Beyoğlu`. */
  municipality: string;
  side: 'europe' | 'asia' | 'water' | 'islands';
  /** Map neighbourhoods (mahalle) that form this piece, `Beyoğlu/Cihangir Mahallesi`. Each belongs to one district only. */
  neighbourhoods: readonly string[];
  center: LatLon;
  about: LocalText;
  style: DistrictStyle;
  life: DistrictLife;
  landmarks: readonly LandmarkEntry[];
  places?: readonly DistrictPlace[];
  props?: readonly PropSpot[];
  people?: readonly NpcSpot[];
  vehicles?: readonly VehicleSpot[];
  /** Hidden blue beads (nazar) to collect, metres above the ground. */
  beads?: ReadonlyArray<{ at: LatLon; y: number; hint: LocalText }>;
  clear?: readonly ClearZone[];
  terrain?: readonly TerrainPatch[];
  ground?: readonly GroundPatch[];
  trees?: readonly TreeRow[];
  /** Per-building corrections by OSM id. */
  buildings?: Readonly<Record<string, { height?: number; floors?: number; facade?: FacadeStyle; roof?: RoofStyle; color?: string }>>;
}

/** Default export of a landmark file. */
export interface LandmarkBuilder {
  /** Pure: same output for the same input, no DOM, no scene. LOD 2 stays under 1500 triangles. */
  build(b: ModelBuilderApi, opts: { lod: Lod }): void;
  /** Extra colliders; the ones added through the builder are always used. */
  colliders?: readonly ColliderShape[];
  /** Optional behaviour while the landmark is near: lights, doors, interactions. */
  live?(ctx: GameContext, site: LandmarkSite): { update?(dt: number): void; dispose(): void } | void;
}

export interface LandmarkSite {
  readonly id: string;
  readonly position: Vec3;
  readonly yaw: number;
  toWorld(local: Vec3): Vec3;
  node(name: string): import('three/webgpu').Object3D | undefined;
}

/** `src/content/rail/<id>.json`: lines that can be watched and driven. */
export interface RailLineDef {
  id: string;
  name: LocalText;
  kind: RailKind;
  color: string;
  /** OSM relation or way ids, in order. */
  osm: readonly string[];
  vehicle: string;
  headwaySeconds: number;
  topSpeedKmh: number;
}
