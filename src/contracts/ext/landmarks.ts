/** Jobs of the `landmarks` module and its addition to `LandmarkEntry`. */
import type { MeshData, ModelData, RenderClass } from '../model.ts';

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
  /** x, z pairs in the frame of the model where it touches the ground. */
  feet: Float32Array;
}

declare module '../jobs.ts' {
  interface JobMap {
    'landmarks/build': { in: LandmarkSource & { lod: 0 | 1 }; out: { model: ModelData; /** The builder has a `live` behaviour. */ live: boolean } };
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
