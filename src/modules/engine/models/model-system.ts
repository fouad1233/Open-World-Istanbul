import { Color, DetachedBindMode, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, Object3D, SkinnedMesh, type BufferGeometry } from 'three/webgpu';
import type { JobService, LightHandle, LightService, ModelData, ModelInstance, ModelService, RenderClass, Unsubscribe } from '@contracts';
import { classMaterial, type PaintPair } from '@kit/render/index.ts';
import { signAtlas } from '@kit/render/sign-atlas.ts';
import { ModelAsset } from './asset.ts';
import { addStaticLights, FollowingLights } from './model-lights.ts';
import { RigidPose } from './rigid-pose.ts';

/** Geometry nobody uses stays this long in memory (bytes): the same few cars leave and come back all the time. */
const IDLE_BYTES = 64 * 2 ** 20;
const NO_COLOR: readonly [string, string] = ['#ffffff', '#202020'];

interface StaticSet {
  root: Group;
  asset: ModelAsset;
  matrices: Float32Array;
}

export class ModelSystem implements ModelService {
  readonly #assets = new Map<string, ModelAsset>();
  readonly #lights: () => LightService | undefined;
  readonly #instances = new Set<ModelInstance>();
  readonly #following = new Set<FollowingLights>();
  /** Static sets whose root is not in the scene yet; frozen in the first frame after it is. */
  readonly #fresh = new Map<StaticSet, (handles: LightHandle[]) => void>();
  readonly #sets = new Set<Unsubscribe>();

  readonly #jobs: () => JobService | undefined;

  constructor(lights: () => LightService | undefined, jobs: () => JobService | undefined = () => undefined) {
    this.#lights = lights;
    this.#jobs = jobs;
  }

  get stats(): { assets: number; idle: number; megabytes: number; instances: number; sets: number } {
    let idle = 0, bytes = 0;
    for (const a of this.#assets.values()) {
      bytes += a.bytes;
      if (!a.users) idle++;
    }
    return { assets: this.#assets.size, idle, megabytes: bytes / 2 ** 20, instances: this.#instances.size, sets: this.#sets.size };
  }

  async prepare(key: string, data: ModelData, { moving = true, priority = 0 }: { moving?: boolean; priority?: number } = {}): Promise<Unsubscribe> {
    const turn = { priority }, jobs = this.#jobs(), id = idOf(key, moving), painted: ModelData['signs'][number][] = [];
    let fresh: ModelAsset | undefined;
    if (jobs && !this.#assets.has(id)) {
      for (const s of data.signs) {
        if (painted.some((p) => p.text === s.text && p.font === s.font)) continue;
        painted.push(s);
        await jobs.main(() => signAtlas().acquire(s.text, s.font), turn);
      }
      const asset = (fresh = await jobs.main(() => new ModelAsset(data, moving, true), turn));
      while (await jobs.main(() => asset.advance(), turn));
    }
    // Somebody may have been faster meanwhile.
    if (fresh && this.#assets.has(id)) fresh.dispose();
    else if (fresh) this.#assets.set(id, fresh);
    const asset = this.#acquire(key, data, moving);
    // The asset holds its texts itself now.
    for (const s of painted) signAtlas().release(s.text, s.font);
    return () => this.#release(asset);
  }

  instantiate(key: string, data: ModelData | (() => ModelData)): ModelInstance {
    const asset = this.#acquire(key, data, true);
    const root = new Group();
    root.name = key;
    const nodes = new Map<string, Object3D>([['root', root]]);
    for (const n of asset.nodes) {
      if (n.name === 'root') continue;
      const o = new Object3D();
      o.name = n.name;
      o.position.fromArray(n.position);
      o.rotation.set(n.rotation[0], n.rotation[1], n.rotation[2]);
      o.updateMatrix();
      nodes.get(n.parent ?? 'root')!.add(o);
      nodes.set(n.name, o);
    }

    const pose = asset.moving ? new RigidPose([...nodes.values()]) : null;
    const paint: PaintPair = [new Color(NO_COLOR[0]), new Color(NO_COLOR[1])];
    const meshes: Mesh[] = [];
    const put = (mesh: Mesh, cls: RenderClass, parent: Object3D): void => {
      dress(mesh, cls);
      mesh.userData.paint = paint;
      parent.add(mesh);
      meshes.push(mesh);
    };
    for (const { cls, geometry } of asset.parts) {
      if (pose) put(skinned(geometry, cls, pose, asset), cls, root);
      else put(new Mesh(geometry, classMaterial(cls)), cls, root);
    }
    for (const r of asset.repeats) for (const m of instancedMeshes(r.parts, r.matrices)) put(m.mesh, m.cls, nodes.get(r.parent)!);
    if (asset.signs) put(new Mesh(asset.signs, classMaterial('sign')), 'sign', root);

    const service = asset.lights.length ? this.#lights() : undefined;
    const lights = service ? new FollowingLights(service, asset.lights, root) : null;
    if (lights) this.#following.add(lights);

    let live = true;
    const instance: ModelInstance = {
      root,
      node: (name) => nodes.get(name),
      anchor: (name) => asset.anchors.get(name),
      setPaint: (primary, secondary) => {
        paint[0].set(primary);
        if (secondary) paint[1].set(secondary);
      },
      setLights: (on) => void (lights && (lights.on = on)),
      dispose: () => {
        if (!live) return;
        live = false;
        this.#instances.delete(instance);
        root.removeFromParent();
        // Materials are shared for ever, so the renderer forgets a mesh only when it is told to.
        for (const m of meshes) m.dispose();
        pose?.dispose();
        lights?.dispose();
        if (lights) this.#following.delete(lights);
        this.#release(asset);
      },
    };
    this.#instances.add(instance);
    return instance;
  }

  instanced(key: string, data: ModelData | (() => ModelData), matrices: Float32Array, opts: { colors?: readonly string[] } = {}): { root: Group; dispose: Unsubscribe } {
    const asset = this.#acquire(key, data, false);
    const root = new Group();
    root.name = `${key} x${matrices.length / 16}`;
    const signs = asset.signs ? [{ cls: 'sign' as const, geometry: asset.signs }] : [];
    const meshes = instancedMeshes([...asset.parts, ...signs], matrices);
    for (const r of asset.repeats) meshes.push(...instancedMeshes(r.parts, combine(matrices, r.matrices)));
    for (const { mesh, cls } of meshes) {
      dress(mesh, cls);
      if (cls !== 'paint') continue;
      mesh.userData.paint = [new Color(opts.colors ? '#ffffff' : NO_COLOR[0]), new Color(NO_COLOR[1])] satisfies PaintPair;
      if (opts.colors) mesh.instanceColor = copyColors(opts.colors, mesh.count);
    }
    if (meshes.length) root.add(...meshes.map((m) => m.mesh));

    let live = true, handles: LightHandle[] = [];
    const set: StaticSet = { root, asset, matrices: asset.lights.length ? matrices.slice() : matrices };
    this.#fresh.set(set, (h) => (handles = h));
    const dispose = (): void => {
      if (!live) return;
      live = false;
      this.#fresh.delete(set);
      this.#sets.delete(dispose);
      root.removeFromParent();
      for (const { mesh } of meshes) mesh.dispose();
      for (const h of handles) h.remove();
      this.#release(asset);
    };
    this.#sets.add(dispose);
    return { root, dispose };
  }

  /** Once per frame, before the picture is drawn. */
  update(): void {
    for (const f of this.#following) f.update();
    for (const [set, done] of this.#fresh) {
      if (!set.root.parent) continue;
      this.#fresh.delete(set);
      set.root.updateMatrix();
      set.root.matrixAutoUpdate = false;
      const service = set.asset.lights.length ? this.#lights() : undefined;
      if (service) done(addStaticLights(service, set.asset.lights, set.root, set.matrices));
    }
  }

  dispose(): void {
    for (const i of [...this.#instances]) i.dispose();
    for (const d of [...this.#sets]) d();
    for (const a of this.#assets.values()) a.dispose();
    this.#assets.clear();
  }

  /** The moving and the frozen version of a model are different geometry. */
  #acquire(key: string, data: ModelData | (() => ModelData), moving: boolean): ModelAsset {
    const id = idOf(key, moving);
    let asset = this.#assets.get(id);
    if (!asset) asset = new ModelAsset(typeof data === 'function' ? data() : data, moving);
    // Back to the end of the map: the front holds what was used longest ago.
    else this.#assets.delete(id);
    this.#assets.set(id, asset);
    asset.users++;
    return asset;
  }

  #release(asset: ModelAsset): void {
    if (--asset.users > 0) return;
    let idle = 0;
    for (const a of this.#assets.values()) if (!a.users) idle += a.bytes;
    for (const [id, a] of this.#assets) {
      if (idle <= IDLE_BYTES) return;
      if (a.users) continue;
      this.#assets.delete(id);
      a.dispose();
      idle -= a.bytes;
    }
  }
}

const idOf = (key: string, moving: boolean): string => `${moving ? 'moving' : 'static'}:${key}`;

/** Shadow flags; the meshes themselves never move inside their model. */
function dress(mesh: Mesh, cls: RenderClass): void {
  mesh.castShadow = cls !== 'glass' && cls !== 'sign';
  mesh.receiveShadow = cls !== 'glass';
  mesh.matrixAutoUpdate = false;
}

function skinned(geometry: BufferGeometry, cls: RenderClass, pose: RigidPose, asset: ModelAsset): SkinnedMesh {
  const mesh = new SkinnedMesh(geometry, classMaterial(cls));
  // The bone matrices are relative to the model already.
  mesh.bindMode = DetachedBindMode;
  mesh.bind(pose, new Matrix4());
  mesh.boundingSphere = asset.bounds.clone();
  return mesh;
}

/** One instanced mesh per part; they share one matrix buffer. */
function instancedMeshes(parts: ModelAsset['parts'], matrices: Float32Array): Array<{ mesh: InstancedMesh; cls: RenderClass }> {
  const shared = new InstancedBufferAttribute(matrices.slice(), 16);
  return parts.map(({ cls, geometry }) => {
    const mesh = new InstancedMesh(geometry, classMaterial(cls), 0);
    mesh.instanceMatrix = shared;
    mesh.count = shared.count;
    mesh.computeBoundingSphere();
    return { cls, mesh };
  });
}

/** One paint colour per copy; big repeated parts have several matrices per copy in a row. */
function copyColors(colors: readonly string[], count: number): InstancedBufferAttribute {
  const out = new Float32Array(count * 3), c = new Color(), run = count / colors.length;
  for (let i = 0; i < count; i++) c.set(colors[Math.floor(i / run)]!).toArray(out, i * 3);
  return new InstancedBufferAttribute(out, 3);
}

/** Every outer matrix times every inner one. */
function combine(outer: Float32Array, inner: Float32Array): Float32Array {
  const out = new Float32Array((outer.length * inner.length) / 16), a = new Matrix4(), b = new Matrix4();
  let k = 0;
  for (let i = 0; i < outer.length; i += 16) {
    a.fromArray(outer, i);
    for (let j = 0; j < inner.length; j += 16) {
      b.fromArray(inner, j).premultiply(a).toArray(out, k);
      k += 16;
    }
  }
  return out;
}
