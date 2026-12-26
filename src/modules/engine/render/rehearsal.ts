import { Group, type Material, type Mesh, type Object3D, type Scene } from 'three/webgpu';

/** What still has to be seen of a thing on the stage before its shaders are there. */
export interface Part { picture: boolean; shadow: boolean; age: number }
interface Actor { proxy: Mesh; part: Part; done: (() => void) | undefined }
interface Waiting { mesh: Mesh; done: (() => void) | undefined }

/** Things at once behind a cover, behind a menu and while somebody plays. */
const TOGETHER = { covered: 30, paused: 12, playing: 1 } as const;
/** Pictures between two things while somebody plays, after new shaders and after none, and between two looks through the scene. */
const REST = 6, SHORT_REST = 2, LOOK = { covered: 15, paused: 20, playing: 120 } as const;
/** Pictures after which a thing leaves the stage in any case: its shadow may be switched off, or no map is due. */
const LONGEST = 40;

export type Audience = keyof typeof TOGETHER;

/**
 * Two meshes with the same signature share their shaders. Materials count one by one, although some of them would share too:
 * finding that out costs more than a rehearsal that turns out to be unnecessary.
 */
export function signature(mesh: Mesh): string {
  const { geometry, material } = mesh, kind = mesh as unknown as { isInstancedMesh?: boolean; isSkinnedMesh?: boolean; isBatchedMesh?: boolean; instanceColor?: unknown };
  let key = Array.isArray(material) ? material.map((m) => m.id).join('+') : String(material.id);
  for (const name in geometry.attributes) {
    const a = geometry.attributes[name]!;
    key += `,${name}${a.itemSize}${a.array.constructor.name[0]}${a.array.BYTES_PER_ELEMENT}${a.normalized ? 'n' : ''}`;
  }
  return `${key}|${kind.isInstancedMesh ? 'i' : ''}${kind.instanceColor ? 'c' : ''}${kind.isSkinnedMesh ? 's' : ''}${kind.isBatchedMesh ? 'b' : ''}${mesh.receiveShadow ? 'r' : ''}${mesh.castShadow ? 'd' : ''}`;
}

/**
 * Has shaders written before the player meets the thing. One of every kind that hangs in the scene, hidden or behind the camera,
 * is put on a stage for a few pictures: it goes through every pass like everything else, but `ShaderGate` draws nothing of it.
 */
export class Rehearsal {
  readonly parts = new Map<object, Part>();
  readonly #scene: Scene;
  readonly #stage = new Group();
  #actors: Actor[] = [];
  readonly #waiting: Waiting[] = [];
  #seen = new WeakSet<Object3D>();
  readonly #known = new Set<string>();
  #look = 0;
  #rest = 0;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#stage.name = 'rehearsal';
    this.#stage.matrixWorldAutoUpdate = false;
  }

  /** Things that wait or stand on the stage. */
  get left(): number {
    return this.#waiting.length + this.#actors.length;
  }

  /** Another chain of passes needs other shaders for everything. */
  again(): void {
    this.#seen = new WeakSet();
    this.#known.clear();
    this.#look = 0;
  }

  /** A thing that is not in the scene yet, with all its parts. Comes before everything else. */
  ask(object: Object3D): Promise<void> {
    const found: Mesh[] = [];
    object.traverse((o) => {
      if (this.#isKind(o)) found.push(o);
    });
    return Promise.all(found.map((mesh) => new Promise<void>((done) => this.#waiting.unshift({ mesh, done })))).then(() => {});
  }

  /** Before the picture. `search` = look for new kinds of things in the scene, not only at what was asked for. */
  open(audience: Audience, search = true): void {
    if (search && --this.#look <= 0) {
      this.#look = LOOK[audience];
      this.#scene.traverse((o) => {
        if (this.#isNew(o)) this.#waiting.push({ mesh: o, done: undefined });
      });
    }
    this.#fill(audience);
    if (this.#actors.length) this.#scene.children.push(this.#stage);
  }

  #fill(audience: Audience): void {
    if (audience === 'playing' && this.#rest-- > 0) return;
    while (this.#actors.length < TOGETHER[audience] && this.#waiting.length) {
      const { mesh, done } = this.#waiting.shift()!, proxy = Object.create(mesh) as Mesh;
      // A stand-in: everything as the original, but always in the picture and with listeners of its own.
      Object.assign(proxy, { visible: true, frustumCulled: false, children: [], _listeners: undefined });
      proxy.parent = this.#stage;
      const part = { picture: true, shadow: mesh.castShadow, age: 0 };
      this.#stage.children.push(proxy);
      this.parts.set(proxy, part);
      this.#actors.push({ proxy, part, done });
    }
  }

  /** After the picture: who has been through all passes leaves. `built` = it had shaders written. */
  close(built = false): void {
    if (!this.#actors.length) return;
    this.#rest = built ? REST : Math.min(this.#rest, SHORT_REST);
    const { children } = this.#scene, at = children.lastIndexOf(this.#stage);
    if (at >= 0) children.splice(at, 1);
    this.#actors = this.#actors.filter(({ proxy, part, done }) => {
      if ((part.picture || part.shadow) && ++part.age < LONGEST) return true;
      this.parts.delete(proxy);
      this.#stage.children.splice(this.#stage.children.indexOf(proxy), 1);
      proxy.dispatchEvent({ type: 'dispose' } as never);
      done?.();
      return false;
    });
  }

  #isNew(o: Object3D): o is Mesh {
    if (this.#seen.has(o)) return false;
    this.#seen.add(o);
    return this.#isKind(o);
  }

  /** A mesh of a kind that has not been on the stage yet. */
  #isKind(o: Object3D): o is Mesh {
    const mesh = o as Mesh, material = mesh.material as Material | Material[] | undefined;
    if (!mesh.isMesh || !mesh.geometry || !material) return false;
    const key = signature(mesh);
    if (this.#known.has(key)) return false;
    this.#known.add(key);
    return true;
  }
}
