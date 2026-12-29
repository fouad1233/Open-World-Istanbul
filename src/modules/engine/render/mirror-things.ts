import { Frustum, Sphere, type InstancedMesh, type Mesh, type Object3D, type PerspectiveCamera, type Vector3 } from 'three/webgpu';

/** Layer of what the mirror shows. Layer 0 is the picture, 8 to 15 belong to the shadow maps. */
export const MIRROR_LAYER = 16;
const BIT = 1 << MIRROR_LAYER;
/** Draw calls of one mirror image. */
const MOST = 150;
/** Smaller than this many pixels of the mirror it would only be noise; what is in it already may shrink a little before it leaves. */
const SMALL = 5, KEEP = 0.75;
/** Never mirrored, with everything below it: the sky (water knows it exactly), the far lamps (they are the streaks of `horizon.ts`), the water itself, tricks for the eye of the camera, tiny things. */
const NEVER = /^(sky$|city lights|stars|sun|sea|wakes|ponds|underwater|vfx|rehearsal|occluder|grass|litter|relief|fine relief|goods|splashes|lightning|shades under feet|lamps on wet ground|street names|shopfronts-texts|missions|held|interior|precipitation|environment|exposure|rails detail|rails wires)/;
/** Too small for the sea, but right in front of whoever looks into a puddle. */
const NEAR_ONLY = /^(people|hero|characters|animals|street props|shop signs|boards|parked cars|lamp glow)/;

interface Thing { mesh: Mesh; size: number }

/** Names what is large enough to be seen in the water: the largest `MOST` things in front of the mirrored camera get its layer. */
export class MirrorThings {
  /** How many are in the last image, and how many would have been worth it. */
  count = 0;
  found = 0;
  readonly #frustum = new Frustum();
  readonly #sphere = new Sphere();
  readonly #list: Thing[] = [];
  readonly #names = new WeakMap<Object3D, number>();
  #n = 0;
  #street = false;
  #pixels = 1;
  #eye!: Vector3;

  choose(scene: Object3D, camera: PerspectiveCamera, eye: Vector3, pixels: number, street: boolean): void {
    this.#frustum.setFromProjectionMatrix(camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    this.#n = 0;
    this.#street = street;
    this.#pixels = pixels;
    this.#eye = eye;
    this.#walk(scene);
    const list = this.#list;
    for (let i = this.#n; i < list.length; i++) list[i]!.size = -1;
    list.sort((a, b) => b.size - a.size);
    this.found = this.#n;
    this.count = Math.min(this.#n, MOST);
    for (let i = 0; i < this.count; i++) list[i]!.mesh.layers.mask |= BIT;
    // Nothing that has left the city may be held here.
    list.length = this.#n;
  }

  #walk(o: Object3D): void {
    if (!o.visible) return;
    // Before the name is asked: the light of the sun is called like its disc in the sky, and without it the whole image would lie in the shade.
    const light = (o as { isLight?: boolean }).isLight;
    if (light) o.layers.mask |= BIT;
    let name = this.#names.get(o);
    if (name === undefined) this.#names.set(o, (name = NEVER.test(o.name) ? 2 : NEAR_ONLY.test(o.name) ? 1 : 0));
    if (name === 2 || (name === 1 && !this.#street)) return;
    if (!light && (o as Mesh).isMesh) this.#weigh(o as Mesh);
    const { children } = o;
    for (let i = 0; i < children.length; i++) this.#walk(children[i]!);
  }

  #weigh(mesh: Mesh): void {
    const had = (mesh.layers.mask & BIT) !== 0;
    mesh.layers.mask &= ~BIT;
    if (!(mesh.layers.mask & 1)) return;
    let size = 1e6;
    if (mesh.frustumCulled) {
      let own = (mesh as InstancedMesh).boundingSphere ?? mesh.geometry.boundingSphere;
      if (!own) {
        mesh.geometry.computeBoundingSphere();
        own = mesh.geometry.boundingSphere!;
      }
      const s = this.#sphere.copy(own).applyMatrix4(mesh.matrixWorld);
      if (s.center.y + s.radius < 0 || !this.#frustum.intersectsSphere(s)) return;
      size = (2 * s.radius * this.#pixels) / Math.max(1, s.center.distanceTo(this.#eye) - s.radius);
    }
    if (size < SMALL * (had ? KEEP : 1)) return;
    const thing = (this.#list[this.#n++] ??= { mesh, size });
    thing.mesh = mesh;
    thing.size = size;
  }
}
