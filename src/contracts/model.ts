/**
 * Pure model data. Builders (`@kit/model` ModelBuilder) produce it without touching the DOM, the GPU or
 * the scene, so the same builder runs on the main thread, in a worker, in Node tests and in bake tools.
 *
 * Model space: +X right, +Y up, -Z forward (front). Origin on the ground, centred.
 */
import type { Vec3 } from './common.ts';

/** 0 = close-up, 1 = 150 m and beyond, 2 = skyline silhouette. */
export type Lod = 0 | 1 | 2;

/** One draw call per class and node. */
export type RenderClass = 'solid' | 'glass' | 'paint' | 'foliage' | 'sign';

/** Triangles of one render class. All arrays are per vertex except `indices`. */
export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  /** Texture coordinates in metres, so textures keep their real-world scale. */
  uvs: Float32Array;
  /** RGB tint (sRGB) and A = ambient occlusion, 255 = fully lit. */
  colors: Uint8Array;
  /** Index into the material table (`@kit/materials` MATERIALS). */
  materials: Float32Array;
  indices: Uint32Array;
}

/** A separately movable part: wheel, door, rotor, crane arm. `root` always exists. */
export interface ModelNode {
  name: string;
  parent: string | null;
  position: Vec3;
  /** Euler XYZ. */
  rotation: Vec3;
  meshes: Partial<Record<RenderClass, MeshData>>;
}

export interface ModelInstances {
  /** The repeated part, drawn with one instanced call. */
  node: ModelNode;
  /** Column-major 4x4 matrices, 16 floats each. */
  matrices: Float32Array;
}

export type ColliderShape =
  | { shape: 'box'; center: Vec3; halfExtents: Vec3; rotation?: Vec3 }
  | { shape: 'cylinder'; center: Vec3; radius: number; halfHeight: number; rotation?: Vec3 }
  | { shape: 'sphere'; center: Vec3; radius: number }
  | { shape: 'hull'; points: Float32Array }
  | { shape: 'mesh'; positions: Float32Array; indices: Uint32Array }
  /** Square terrain patch from its north-west corner: (cells + 1)² heights, row by row from the north. */
  | { shape: 'heightfield'; cells: number; size: number; heights: Float32Array };

export interface ModelLight {
  position: Vec3;
  color: string;
  /** Candela-like; 40 = shop sign, 150 = street lamp, 600 = floodlight. */
  intensity: number;
  range: number;
  /** `night` lights switch on after sunset. */
  when: 'night' | 'always';
  /** Spot lights set a direction and an angle. */
  direction?: Vec3;
  angle?: number;
}

/** A named point other systems look for: `seat.driver`, `door.main`, `sit.1`, `exhaust.l`, `npc.imam`. */
export interface ModelAnchor {
  name: string;
  position: Vec3;
  /** Rotation about +Y; 0 looks to -Z. */
  yaw: number;
}

/** Text painted at runtime on a quad of the `sign` render class. */
export interface ModelSign {
  text: string;
  /** Quad corners: bottom-left, bottom-right, top-right, top-left. */
  corners: [Vec3, Vec3, Vec3, Vec3];
  background: string;
  color: string;
  font: 'sans' | 'serif' | 'display' | 'plate' | 'neon';
  /** 0..1 emissive strength at night. */
  glow: number;
}

export interface ModelData {
  nodes: ModelNode[];
  instances: ModelInstances[];
  colliders: ColliderShape[];
  lights: ModelLight[];
  anchors: ModelAnchor[];
  signs: ModelSign[];
  bounds: { min: Vec3; max: Vec3 };
  triangles: number;
  /** Likely mistakes found while building, each with the call that made it. */
  warnings?: string[];
}
