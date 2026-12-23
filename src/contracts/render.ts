/** Picture and atmosphere. Materials come from `@kit/materials`; never create a renderer or a scene. */
import type * as THREE from 'three/webgpu';
import type { ModelData } from './model.ts';
import type { Point3, Unsubscribe, Vec3 } from './common.ts';
import type { QualityLevel } from './kernel.ts';

/** Numbers every visual system reads to stay inside the frame budget. */
export interface QualityPreset {
  level: QualityLevel;
  renderScale: number;
  shadowMapSize: number;
  shadowDistance: number;
  shadowCascades: number;
  nearRadius: number;
  midRadius: number;
  farRadius: number;
  /** 0..1 multiplier for props, trees and grass. */
  density: number;
  maxLights: number;
  ambientOcclusion: boolean;
  bloom: boolean;
  antialias: 'none' | 'fxaa' | 'smaa' | 'traa';
  reflections: 'sky' | 'ssr';
  maxVehicles: number;
  maxPedestrians: number;
}

export interface RenderService {
  readonly renderer: THREE.WebGPURenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly backend: 'webgpu' | 'webgl2';
  readonly quality: Readonly<QualityPreset>;
  readonly size: { width: number; height: number };
  /** Builds GPU pipelines ahead of time to avoid a hitch at first sight. */
  precompile(object: THREE.Object3D): Promise<void>;
  capture(): Promise<Blob>;
  readonly stats: { drawCalls: number; triangles: number; gpuMs: number; frameMs: number };
}

/** `lodos` = the warm southerly gale of Istanbul: clear light, high waves. */
export type WeatherId = 'clear' | 'few-clouds' | 'overcast' | 'rain' | 'storm' | 'fog' | 'snow' | 'lodos';

export interface EnvironmentService {
  /** Hours, 0..24. */
  readonly timeOfDay: number;
  readonly day: number;
  /** Game minutes per real second. */
  timeScale: number;
  setTime(hours: number): void;
  readonly weather: WeatherId;
  setWeather(id: WeatherId, seconds?: number): void;
  /** Unit vector towards the sun. */
  readonly sunDirection: Readonly<Point3>;
  /** 0 = day, 1 = full night. */
  readonly night: number;
  /** 0 = dry, 1 = soaked. Tyres and materials read it. */
  readonly wetness: number;
  readonly snow: number;
  readonly wind: Readonly<Point3>;
}

export interface WaterService {
  /** Wave height above y = 0 at the current time; matches what is drawn. */
  heightAt(x: number, z: number): number;
  normalAt(x: number, z: number, out?: Point3): Point3;
  /** Foam trail for boats, call every frame. */
  addWake(id: number, position: Point3, yaw: number, speed: number, width: number): void;
}

export type VfxId =
  | 'smoke' | 'engine-smoke' | 'exhaust' | 'dust' | 'tire-smoke' | 'sparks' | 'explosion' | 'fire'
  | 'splash' | 'spray' | 'blood' | 'debris' | 'muzzle' | 'steam' | 'leaves' | 'confetti' | 'glass';

export interface VfxHandle {
  move(position: Point3): void;
  setRate(rate: number): void;
  stop(): void;
}

export interface VfxService {
  burst(id: VfxId, position: Point3, opts?: { direction?: Point3; scale?: number; color?: string }): void;
  emitter(id: VfxId, position: Point3, opts?: { rate?: number; scale?: number; color?: string }): VfxHandle;
  /** Adds one segment of tyre mark; consecutive calls with the same id connect. */
  skid(id: number, position: Point3, width: number, strength: number): void;
  decal(kind: 'bullet' | 'scorch' | 'blood' | 'oil', position: Point3, normal: Point3, size?: number): void;
}

export interface LightHandle {
  position: THREE.Vector3;
  color: THREE.Color;
  intensity: number;
  range: number;
  visible: boolean;
  remove(): void;
}

/** Thousands of requests, a few dozen real lights: the nearest and strongest win every frame. */
export interface LightService {
  add(light: { position: Vec3; color: string; intensity: number; range: number; when: 'night' | 'always'; direction?: Vec3; angle?: number }): LightHandle;
}

export interface ModelInstance {
  readonly root: THREE.Group;
  node(name: string): THREE.Object3D | undefined;
  anchor(name: string): { position: Vec3; yaw: number } | undefined;
  /** Repaints the `paint` class. */
  setPaint(primary: string, secondary?: string): void;
  dispose(): void;
}

/** Turns `ModelData` into scene objects with the shared materials. */
export interface ModelService {
  /** `key` caches the geometry: later calls with the same key reuse it. */
  instantiate(key: string, data: ModelData | (() => ModelData)): ModelInstance;
  /** Many copies of a static model in one set of draw calls. */
  instanced(key: string, data: ModelData | (() => ModelData), matrices: Float32Array): { root: THREE.Group; dispose: Unsubscribe };
}
