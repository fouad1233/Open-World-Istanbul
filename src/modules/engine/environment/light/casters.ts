import { Sphere, type InstancedMesh, type Mesh, type Object3D, type PerspectiveCamera, type Vector3 } from 'three/webgpu';
import { ShadowView, TEXELS } from './caster-math.ts';

/** First of the layers that only shadow maps look at, one per map. Layer 0 stays the picture. */
const FIRST_LAYER = 8;
const LAYERS = 0xff << FIRST_LAYER;
/** Thickness in metres of small things drawn by other modules in one mesh; the size of the mesh says nothing there. */
const THIN: ReadonlyArray<readonly [RegExp, number]> = [[/^people/, 0.5], [/^animals-bird/, 0.12], [/^animals/, 0.3], [/^fine relief/, 0.15], [/^relief/, 0.47], [/^goods/, 0.3], [/^boards/, 0.6]];

export interface CasterMap { near: number; texel: number; due: boolean }

export const layerOf = (map: number): number => 1 << (FIRST_LAYER + map);

/**
 * Tells every shadow map what to draw. three.js draws all that touches the box of a map; most of that stands behind the
 * camera, throws its shadow out of the picture or is thinner than a texel. `userData.shadowSize` (metres) names the thickness of
 * what a mesh holds, if the mesh is much larger than its parts.
 */
export class Casters {
  readonly #view = new ShadowView();
  readonly #sphere = new Sphere();
  readonly #sizes = new WeakMap<Object3D, number>();
  #maps: readonly CasterMap[] = [];

  /** After the matrices of the scene are final, before the maps are drawn. */
  choose(scene: Object3D, camera: PerspectiveCamera, sun: Vector3, maps: readonly CasterMap[]): void {
    const p = camera.projectionMatrix.elements;
    this.#maps = maps;
    this.#view.set(camera.matrixWorld.elements, 1 / Math.abs(p[0]), 1 / Math.abs(p[5]), sun.x, sun.y, sun.z);
    this.#walk(scene);
  }

  #walk(o: Object3D): void {
    if (!o.visible) return;
    if (o.castShadow && (o as Mesh).isMesh) this.#mark(o as Mesh);
    const { children } = o;
    for (let i = 0; i < children.length; i++) this.#walk(children[i]!);
  }

  #mark(mesh: Mesh): void {
    let layers = 0;
    const s = this.#sphere, free = !mesh.frustumCulled, thick = this.#sizes.get(mesh) ?? this.#measure(mesh);
    if (!free) {
      // Copies of one thing and people with bones keep a sphere of their own.
      let own = (mesh as InstancedMesh).boundingSphere ?? mesh.geometry.boundingSphere;
      if (!own) {
        mesh.geometry.computeBoundingSphere();
        own = mesh.geometry.boundingSphere!;
      }
      s.copy(own).applyMatrix4(mesh.matrixWorld);
    }
    for (let i = 0; i < this.#maps.length; i++) {
      const { due, near, texel } = this.#maps[i]!;
      if (due && (thick || s.radius * 2) >= texel * TEXELS && (free || this.#view.catches(s.center.x, s.center.y, s.center.z, s.radius, near))) layers |= layerOf(i);
    }
    mesh.layers.mask = (mesh.layers.mask & ~LAYERS) | layers;
  }

  /** 0 = the mesh is one thing; its sphere tells. */
  #measure(mesh: Mesh): number {
    const { shadowSize } = mesh.userData as { shadowSize?: number }, size = shadowSize ?? THIN.find(([name]) => name.test(mesh.name))?.[1] ?? 0;
    // Bodies that only throw shadows need not be sent to the picture.
    if (/-shadow$/.test(mesh.name)) mesh.layers.disable(0);
    this.#sizes.set(mesh, size);
    return size;
  }
}
