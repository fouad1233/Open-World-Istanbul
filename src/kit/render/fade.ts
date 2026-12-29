/** One way for everything that arrives or leaves: a screen door that opens pixel by pixel. */
import {
  EventDispatcher, LineBasicNodeMaterial, MeshBasicNodeMaterial, MeshLambertNodeMaterial, MeshMatcapNodeMaterial, MeshNormalNodeMaterial, MeshPhongNodeMaterial, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial,
  MeshToonNodeMaterial, NodeMaterial, Vector3, type Material, type Mesh, type Node, type Object3D,
} from 'three/webgpu';
import { attribute, bool, Fn, fract, mix, positionLocal, renderGroup, screenCoordinate, smoothstep, uniform } from 'three/tsl';

/** Seconds from nothing to everything. */
export const FADE_SECONDS = 0.45;

/** Added to the grain of every pixel, 0..1. The smoothing over time gives every picture another number and takes the mean: the screen door becomes real transparency. Without it 0. */
export const grainStep = uniform(0).setGroup(renderGroup);

/** Even noise per pixel for blending without transparency. Two things that use the same number fit together without holes. */
export const grain = Fn(() => fract(fract(screenCoordinate.x.mul(0.06711056).add(screenCoordinate.y.mul(0.00583715))).mul(52.9829189).add(grainStep)));

/**
 * Two meshes with the same signature share their shaders. Materials count one by one, although some of them would share too:
 * finding that out costs more than writing a shader that turns out to be unnecessary.
 */
export function signature(mesh: Mesh, material: Material | Material[] = mesh.material): string {
  const { geometry } = mesh, kind = mesh as unknown as { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; isBatchedMesh?: boolean; instanceColor?: unknown };
  let key = Array.isArray(material) ? material.map((m) => m.id).join('+') : String(material.id);
  for (const name in geometry.attributes) {
    const a = geometry.attributes[name]!;
    key += `,${name}${a.itemSize}${a.array.constructor.name[0]}${a.array.BYTES_PER_ELEMENT}${a.normalized ? 'n' : ''}`;
  }
  return `${key}|${kind.isInstancedMesh ? 'i' : ''}${kind.instanceColor ? 'c' : ''}${kind.isSkinnedMesh ? 's' : ''}${kind.isBatchedMesh ? 'b' : ''}${mesh.receiveShadow ? 'r' : ''}${mesh.castShadow ? 'd' : ''}`;
}

/** What a thing on its way does: `sign` 1 arrives, -1 makes room pixel by pixel for the one that arrives in its place. */
interface Way { value: number }
const NOWHERE: Way = { value: 1 };

const twins = new WeakMap<Material, NodeMaterial>(), shrinking = new WeakMap<Material, NodeMaterial>(), sources = new WeakMap<Material, Material>();
let ids = 1e9;

/** The materials that come with three.js; `twin` copies them field by field. */
const PLAIN: ReadonlySet<object> = new Set([
  NodeMaterial, MeshBasicNodeMaterial, MeshStandardNodeMaterial, MeshPhysicalNodeMaterial, MeshLambertNodeMaterial, MeshPhongNodeMaterial, MeshToonNodeMaterial, MeshMatcapNodeMaterial, MeshNormalNodeMaterial, LineBasicNodeMaterial,
].map((c) => c.prototype));

/**
 * Has this material a twin? A class of our own may keep `#private` fields, which no copy gets: water, sparks, people. Such a thing
 * arrives at once. A class without them says so with `twinnable = true`.
 */
export const canFade = (m: Material): m is NodeMaterial => PLAIN.has(Object.getPrototypeOf(m) as object) || (m as { twinnable?: boolean }).twinnable === true;

/** A second material that shares all nodes with the first, so uniforms and textures stay in step, and leaves with it. */
function twin(source: Material, name: string, changes: Partial<NodeMaterial>): NodeMaterial {
  if (!canFade(source)) throw new Error(`No twin for ${source.constructor.name}: see canFade`);
  const own = { ...Object.getOwnPropertyDescriptors(source), id: { value: ids++ } };
  const t = Object.create(Object.getPrototypeOf(source) as object, own) as NodeMaterial;
  Object.assign(t, { uuid: crypto.randomUUID(), _listeners: undefined, userData: {}, name: `${source.name} ${name}` }, changes);
  source.addEventListener('dispose', () => EventDispatcher.prototype.dispatchEvent.call(t, { type: 'dispose' } as never));
  return t;
}

/** The same material behind the screen door. Steady things keep the plain one and pay nothing. */
export function fadingMaterial(source: Material): NodeMaterial {
  const known = twins.get(source);
  if (known) return known;
  const share = uniform(1).onObjectUpdate(({ object }: { object?: Object3D | null }) => (object?.userData.fade as Way | undefined ?? NOWHERE).value);
  const door = share.greaterThanEqual(0).select(grain().lessThan(share), grain().greaterThanEqual(share.negate())) as unknown as Node<'bool'>;
  const { maskNode, maskShadowNode } = source as unknown as { maskNode: Node<'bool'> | null; maskShadowNode: Node<'bool'> | null };
  // Grain in the shadow map would only be noise on the ground: shadows come and go at once.
  const fading = twin(source, 'fading', { maskNode: maskNode ? maskNode.and(door) : door, maskShadowNode: maskShadowNode ?? maskNode ?? bool(true) } as unknown as Partial<NodeMaterial>);
  twins.set(source, fading);
  sources.set(fading, source);
  return fading;
}

/** The eye in the frame of the instanced things below: in shadow passes the camera is the sun. */
export const shrinkEye = uniform(new Vector3());
/** Share of its reach over which a thing sinks into the ground. */
const SINK = 0.16;

/**
 * For instanced things with an attribute `foot` (x, y, z of the copy, metres at which it ends): it grows smaller over the last part of its
 * reach and is gone when the list drops it. Costs a few steps per corner, no pixel and no draw call.
 */
export function shrinkingMaterial(source: Material): NodeMaterial {
  const known = shrinking.get(source);
  if (known) return known;
  const foot = attribute<'vec4'>('foot', 'vec4'), left = smoothstep(1 - SINK, 1, foot.xyz.sub(shrinkEye).length().div(foot.w)).oneMinus();
  const place = (source as NodeMaterial).positionNode as Node<'vec3'> | null ?? positionLocal;
  const small = twin(source, 'shrinking', { positionNode: mix(foot.xyz, place, left) });
  shrinking.set(source, small);
  return small;
}

interface Run { start: number; arrive: Swap[]; leave: Swap[]; in: Way; out: Way; done(): void }
interface Swap { mesh: Mesh; plain: Material }

/**
 * Lets whole groups of meshes in and out. A mesh whose fading shader is not written yet changes at once and the shader is written
 * for the next one, so nothing is ever missing.
 */
export class Fades {
  /** Has the shaders of a thing written: `render.precompile`. */
  precompile: ((object: Object3D) => Promise<void>) | null = null;
  readonly #ready = new Map<string, boolean>();
  readonly #runs = new Set<Run>();
  /** Milliseconds; before the first `update` nobody watches and everything is simply there. */
  #seen = -Infinity;

  get running(): number {
    return this.#runs.size;
  }

  /** `arrive` comes while `leave`, its old version, goes. Afterwards `done`. Both must be in the scene and visible. */
  run(arrive: Object3D | null, leave: Object3D | null, done: () => void = () => {}): void {
    const now = performance.now(), coming = arrive ? this.#meshes(arrive) : [], going = leave ? this.#meshes(leave) : [];
    if (now - this.#seen > 300 || !(coming.length || going.length)) return done();
    const run: Run = { start: now, arrive: coming, leave: going, in: { value: 0 }, out: { value: -1e-6 }, done };
    for (const s of coming) this.#dress(s, run.in);
    for (const s of going) this.#dress(s, run.out);
    this.#runs.add(run);
  }

  /** Once per frame. */
  update(): void {
    const now = (this.#seen = performance.now());
    for (const run of this.#runs) {
      const t = (now - run.start) / (FADE_SECONDS * 1000);
      if (t < 1) {
        run.in.value = t;
        run.out.value = -Math.max(t, 1e-6);
        continue;
      }
      this.#runs.delete(run);
      for (const s of run.arrive) undress(s, run.in);
      run.done();
      for (const s of run.leave) undress(s, run.out);
    }
  }

  /** Everything is there at once. */
  finish(): void {
    for (const run of this.#runs) run.start = -Infinity;
    this.update();
  }

  #meshes(root: Object3D): Swap[] {
    const out: Swap[] = [];
    root.traverse((o) => {
      const mesh = o as Mesh, now = mesh.material as Material | undefined, plain = (now && sources.get(now)) ?? now;
      if (!mesh.isMesh || !plain || Array.isArray(plain) || !canFade(plain)) return;
      const key = signature(mesh, plain), ready = this.#ready.get(key);
      if (ready === undefined) this.#prepare(key, mesh, fadingMaterial(plain));
      else if (ready) out.push({ mesh, plain });
    });
    return out;
  }

  #prepare(key: string, mesh: Mesh, twin: Material): void {
    if (!this.precompile) return;
    this.#ready.set(key, false);
    const double = Object.create(mesh, { material: { value: twin, writable: true }, children: { value: [], writable: true } }) as Mesh;
    void this.precompile(double).then(() => this.#ready.set(key, true));
  }

  /** A mesh that already fades takes the new way: it was coming and goes again. */
  #dress(s: Swap, way: Way): void {
    s.mesh.userData.fade = way;
    s.mesh.material = fadingMaterial(s.plain);
  }
}

function undress({ mesh, plain }: Swap, way: Way): void {
  if (mesh.userData.fade !== way) return;
  mesh.userData.fade = undefined;
  if (mesh.material === fadingMaterial(plain)) mesh.material = plain;
}
