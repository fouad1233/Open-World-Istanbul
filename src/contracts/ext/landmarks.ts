/** Jobs of the `landmarks` module and its addition to `LandmarkEntry`. */
import type { ColliderShape, MeshData, ModelData, RenderClass } from '../model.ts';
import type { FloorSource } from './world.ts';

/** `file` is the path below `src/content/districts/` without extension, `id` also seeds the random numbers of the builder. */
export interface LandmarkSource {
  file: string;
  id: string;
}

/** What is left of a landmark on the horizon, one mesh per render class in the frame of the model. */
export type SilhouetteMeshes = Partial<Record<RenderClass, MeshData>>;

export interface Silhouette {
  /** LOD 2 as it was built. */
  full: SilhouetteMeshes;
  /** A few hundred triangles for places where the whole landmark is smaller than some 60 pixels. */
  coarse: SilhouetteMeshes;
  /** Middle lines of everything slender, 12 numbers each: see `bake/threads.ts`. */
  threads: Float32Array;
  /** Per vertex of `full.solid` and `coarse.solid`: way from the middle line of a slender body and its half width; `null` = no such body. */
  thin: { full: Int16Array | null; coarse: Int16Array | null };
  /** x, z pairs in the frame of the model where it touches the ground. */
  feet: Float32Array;
}

/** Terrain heights on the 4 m lattice of the map, row by row from the north. */
export interface GroundPatch {
  x: number;
  z: number;
  columns: number;
  rows: number;
  heights: Float32Array;
}

/** What a landmark changes for somebody on foot, one byte per square metre of the world. */
export interface FootPatch {
  x: number;
  z: number;
  columns: number;
  rows: number;
  /** 0 = what the map says, 1 = nobody can stand here, 2 = floor of the landmark. */
  cells: Uint8Array;
}

/** Walkable floors of one landmark in half metres, axes of the world. Only squares of 8 m that differ from the terrain are kept. */
export interface FloorRaster {
  x: number;
  z: number;
  /** Heights in `data` count from here. */
  y: number;
  /** 8 m squares per row and column. */
  columns: number;
  rows: number;
  /** Start of each square in `data`, -1 = terrain only. */
  start: Int32Array;
  /** Centimetres above `y`; -32768 = terrain, 32767 = wall. */
  data: Int16Array;
  foot: FootPatch;
  /** Steps to sit on: x, y, z of the seat and the yaw down the stairs. */
  seats: Float32Array;
}

/** The ground that landmarks bring: stairs, plinths, courts, terraces. A few array reads per question, never a ray. */
export interface FloorService extends FloorSource {
  /** By id of the landmark. */
  readonly patches: ReadonlyMap<string, FootPatch>;
}

declare module '../services.ts' {
  interface ServiceMap { floors: FloorService }
}
declare module '../events.ts' {
  interface GameEventMap {
    /** The floor of a landmark came, changed or went. Rectangle in world metres. */
    'landmarks:floor': { id: string; x0: number; z0: number; x1: number; z1: number };
  }
}
declare module '../jobs.ts' {
  interface JobMap {
    'landmarks/build': { in: LandmarkSource & { lod: 0 | 1 }; out: { model: ModelData; /** The builder has a `live` behaviour. */ live: boolean } };
    /** `null`: the landmark has no collision. */
    'landmarks/floor': { in: { colliders: ColliderShape[]; position: [number, number, number]; yaw: number; ground: GroundPatch }; out: FloorRaster | null };
    /** One entry per source, in the same order; a landmark that throws answers with its message. */
    'landmarks/silhouettes': { in: LandmarkSource[]; out: Array<Silhouette | { error: string }> };
  }
}
declare module '../content.ts' {
  interface LandmarkEntry {
    /** Colour of the floodlights after dark, `false` for none. Default: warm white for historic kinds, none for the others. */
    floodlight?: string | false;
  }
}
