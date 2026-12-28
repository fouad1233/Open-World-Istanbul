import { modelNormalMatrix, modelWorldMatrixInverse } from 'three/tsl';
import type { BufferAttribute, BufferGeometry, Object3D, WebGPURenderer } from 'three/webgpu';

interface Frame { renderId: number; frameId: number; object: unknown; camera: unknown; updateNode(node: ShaderNode): void; updateBeforeNode(node: UpdateNode): void }
interface ShaderNode { type: string; scope?: string; value?: unknown; getUpdateType(frame: Frame): string; updateReference(frame: Frame): unknown; update(frame: Frame): unknown }
interface UpdateNode { getUpdateBeforeType(frame: Frame): string; getUpdateAfterType(frame: Frame): string }
interface Uniform { getValue(): unknown; nodeUniform?: { node: ShaderNode } }
interface Versioned { id: number; version: number }
interface Binding {
  groupNode?: { shared: boolean };
  isNodeUniformsGroup?: boolean; isNodeUniformBuffer?: boolean; isSampledTexture?: boolean; isStorageBuffer?: boolean;
  uniforms?: Uniform[]; texture?: Versioned; textureNode?: { value?: Versioned }; attribute?: Versioned; updateRanges?: unknown[];
  update(): boolean; clearUpdateRanges?(): void;
}
interface ShaderState { updateNodes: ShaderNode[]; updateBeforeNodes: UpdateNode[]; updateAfterNodes: UpdateNode[] }
/** What a material may change without a new version. */
interface Look {
  version: number; side: number; blending: number; transparent: boolean; depthWrite: boolean; depthTest: boolean; depthFunc: number; colorWrite: boolean;
  polygonOffset: boolean; polygonOffsetFactor: number; polygonOffsetUnits: number; alphaToCoverage: boolean;
}
type Attribute = BufferAttribute & { data?: { version: number } };

/** three.js keeps one of these for one thing in one pass. */
export interface RenderObject {
  object: Object3D; material: Look; scene: unknown; lightsNode: unknown; context: unknown; geometry: BufferGeometry; camera: unknown; group: unknown; drawRange: unknown;
  getNodeBuilderState(): ShaderState; getBindings(): { bindings: Binding[] }[]; getAttributes(): Attribute[]; dispose(): void;
}

/** What this file needs of the insides of three.js 0.188. */
export interface Insides {
  backend?: { draw(object: RenderObject, info: unknown): void; updateBinding?(binding: Binding): void };
  info?: unknown;
  contextNode?: { id: number; version: number };
  _nodes?: { nodeFrame?: Frame; getNodeFrameForRender?(object: RenderObject): Frame; getCacheKey?(scene: unknown, lights: unknown): number; updateGroup?(binding: Binding): boolean };
  _pipelines?: { isReady?(object: RenderObject): boolean };
  _geometries?: { updateForRender?(object: RenderObject): void };
  _textures?: { get(texture: unknown): { generation?: number } };
  _attributes?: { disposeVersion?: number; get(attribute: unknown): { generation?: number } };
  _currentRenderContext: unknown;
  _currentSourceMaterial?: Look | null;
  _currentRenderBundle?: unknown;
}

/**
 * Which stretch of which render call this is. Shadow maps are drawn while the picture is at work, and afterwards the values that both use belong to
 * the sun: what was brought up to date before them has to be asked again. So the calls in between count, next to the number of the picture itself;
 * either number alone is the same before and after, or the same as that of the last map.
 */
const stretchOf = (inside: Insides): number => {
  const { renderId } = inside._nodes!.nodeFrame!, calls = (inside.info as { calls?: number } | undefined)?.calls ?? renderId;
  return renderId * 2 ** 20 + Math.max(0, calls - renderId);
};

/** Something many kinds share, and when it was done last. */
class Once<T> {
  done = -1;
  readonly what: T;
  constructor(what: T) {
    this.what = what;
  }
}

/** A list of numbers that notices when it is written differently from last time. */
class Numbers {
  changed = false;
  readonly #list: number[] = [];
  #at = 0;

  begin(): void {
    this.#at = 0;
    this.changed = false;
  }

  see(value: number): void {
    if (this.#list[this.#at] !== value) {
      this.#list[this.#at] = value;
      this.changed = true;
    }
    this.#at++;
  }

  /** The numbers of a uniform; false = it holds something else. */
  spread(value: unknown): boolean {
    if (typeof value === 'number') this.see(value);
    else if (typeof value === 'boolean') this.see(value ? 1 : 0);
    else if (!value || typeof value !== 'object') return false;
    else {
      const v = value as { elements?: ArrayLike<number>; isColor?: boolean; r: number; g: number; b: number; x?: number; y?: number; z?: number; w?: number };
      if (v.elements) for (let i = 0; i < v.elements.length; i++) this.see(v.elements[i]!);
      else if (v.isColor) {
        this.see(v.r);
        this.see(v.g);
        this.see(v.b);
      } else if (v.x === undefined || v.y === undefined) return false;
      else {
        this.see(v.x);
        this.see(v.y);
        if (v.z !== undefined) this.see(v.z);
        if (v.w !== undefined) this.see(v.w);
      }
    }
    return true;
  }
}

/** All things with the same shader and the same material in the same pass: whatever does not belong to the single thing is looked at once for all of them. */
class Kind {
  /** The render call in which it was looked at. */
  render = -1;
  /** How often something was found changed that needs the long way, and how often only numbers. */
  age = 0;
  numbers = 0;
  readonly material: Look;
  readonly source: Look | null;
  /** Glass is drawn twice, first its back; the record does not say which one it is. */
  readonly pass: string | null;
  /** Every pass has shared buffers of its own. */
  readonly context: unknown;
  /** Records that belong to it. With the last one the renderer throws the shared buffers away, so the kind must go too. */
  users = 0;
  /** Values of the shader that depend on the thing itself, beyond its place. */
  readonly asks: ShaderNode[] = [];
  /** All values that are asked with a thing or a material in hand. */
  readonly each: ShaderNode[] = [];
  /** Must be asked before every single drawing. */
  restless: boolean;
  readonly #once: { node: Once<ShaderNode>; frame: boolean }[] = [];
  readonly #before: UpdateNode[];
  readonly #groups: Once<Binding>[] = [];
  readonly #uniforms: Uniform[] = [];
  readonly #textures: Binding[] = [];
  readonly #buffers: Once<Versioned>[] = [];
  /** What decides whether the shader itself is still the right one. */
  readonly #shader = new Numbers();
  readonly #looks = new Numbers();
  readonly #values = new Numbers();

  constructor(object: RenderObject, source: Look | null, pass: string | null, frame: Frame, once: <T extends object>(what: T) => Once<T>) {
    const state = object.getNodeBuilderState(), own = new Set<ShaderNode>(), probe = new Numbers();
    this.material = object.material;
    this.source = source;
    this.pass = pass;
    this.context = object.context;
    this.#before = state.updateBeforeNodes;
    this.restless = state.updateAfterNodes.length > 0 || state.updateBeforeNodes.some((n) => n.getUpdateBeforeType(frame) === 'object');
    for (const node of state.updateNodes) {
      const type = node.getUpdateType(frame);
      if (type !== 'object') {
        if (type !== 'none') this.#once.push({ node: once(node), frame: type === 'frame' });
        continue;
      }
      this.each.push(node);
      if (node === (modelNormalMatrix as unknown) || node === (modelWorldMatrixInverse as unknown) || (node.type === 'ModelNode' && node.scope !== 'viewPosition')) {
        own.add(node);
        continue;
      }
      // Listeners inside a shader do something for every thing.
      if (node.type === 'EventNode') this.restless = true;
      const { thing, camera } = whatItReads(node, frame);
      if (camera) this.restless = true;
      if (!thing) continue;
      own.add(node);
      this.asks.push(node);
      if (!probe.spread(node.value)) this.restless = true;
    }
    for (const { bindings } of object.getBindings()) for (const b of bindings) {
      if (b.isSampledTexture) this.#textures.push(b);
      else if (b.isStorageBuffer) this.#buffers.push(once(b.attribute!));
      else if (b.groupNode?.shared) this.#groups.push(once(b));
      else if (b.isNodeUniformBuffer) this.restless = true;
      else if (b.isNodeUniformsGroup) for (const u of b.uniforms!) if (!u.nodeUniform || !own.has(u.nodeUniform.node)) this.#uniforms.push(u);
    }
  }

  /** The first of the kind in a render call: brings everything they share up to date. False = this one must take the long way. */
  refresh(object: RenderObject, inside: Insides): boolean {
    const nodes = inside._nodes!, { frameId } = nodes.nodeFrame!;
    // First of all: the nodes of an old shader may belong to lights that are gone.
    if (this.#outdated(object, inside)) return false;
    // These may draw other pictures, shadow maps for example.
    for (const node of this.#before) nodes.getNodeFrameForRender!(object).updateBeforeNode(node);
    const stretch = stretchOf(inside);
    for (const { what, done } of this.#buffers) if (what.version !== done) return false;
    const frame = nodes.getNodeFrameForRender!(object);
    for (const { node, frame: perFrame } of this.#once) {
      const now = perFrame ? frameId : stretch;
      if (node.done === now) continue;
      node.done = now;
      frame.updateNode(node.what);
    }
    for (const node of this.each) {
      node.updateReference(frame);
      node.update(frame);
    }
    for (const group of this.#groups) {
      if (group.done === stretch) continue;
      group.done = stretch;
      const b = group.what;
      if (!nodes.updateGroup!(b)) continue;
      if (b.update()) inside.backend!.updateBinding!(b);
      if (b.updateRanges?.length) b.clearUpdateRanges!();
    }
    return !this.look(object, inside);
  }

  /** True = something changed that every one of them has to learn the long way. */
  look(object: RenderObject, inside: Insides): boolean {
    this.render = stretchOf(inside);
    const m = this.source ?? this.material, o = this.material, looks = this.#looks, values = this.#values, { _textures: textures, _attributes: attributes } = inside;
    this.#outdated(object, inside);
    looks.begin();
    looks.see(m.side);
    looks.see(o.side);
    looks.see(m.blending);
    looks.see(o.depthFunc);
    looks.see(m.polygonOffsetFactor);
    looks.see(m.polygonOffsetUnits);
    looks.see((m.transparent ? 1 : 0) | (m.depthWrite ? 2 : 0) | (m.depthTest ? 4 : 0) | (m.colorWrite ? 8 : 0) | (m.polygonOffset ? 16 : 0) | (m.alphaToCoverage ? 32 : 0));
    for (const { textureNode, texture } of this.#textures) {
      const t = (textureNode?.value ?? texture)!;
      looks.see(t.id);
      looks.see(t.version);
      looks.see(textures!.get(t).generation ?? 0);
    }
    for (const b of this.#buffers) looks.see(attributes!.get(b.what).generation ?? 0);
    values.begin();
    for (const u of this.#uniforms) values.spread(u.getValue());
    if (looks.changed) this.age++;
    if (values.changed) this.numbers++;
    return looks.changed;
  }

  #outdated(object: RenderObject, { _nodes: nodes, contextNode }: Insides): boolean {
    const s = this.#shader;
    s.begin();
    s.see((this.source ?? this.material).version);
    s.see(this.material.version);
    s.see(nodes!.getCacheKey!(object.scene, object.lightsNode));
    s.see(contextNode ? contextNode.id + contextNode.version / 4096 : 0);
    if (s.changed) this.age++;
    return s.changed;
  }

  /** After the long way the card has all buffers. */
  sent(): void {
    for (const b of this.#buffers) b.done = b.what.version;
  }
}

/** What was true when a thing was last drawn the long way. */
class Known {
  gone = false;
  age = -1;
  numbers = -1;
  disposals = -1;
  versions = -1;
  receive = false;
  readonly object: RenderObject;
  readonly kind: Kind;
  readonly place = new Float64Array(16);
  readonly own = new Numbers();
  /** Uniform buffers of its own. */
  readonly groups: Binding[];
  readonly attributes: { version: number }[];
  /** Vertex data by name: a module may put other arrays into the same geometry. */
  readonly names: string[] = [];
  readonly values: unknown[] = [];
  readonly instances: unknown;
  readonly colors: unknown;

  constructor(object: RenderObject, kind: Kind, unused: () => void) {
    kind.users++;
    this.object = object;
    this.kind = kind;
    this.groups = object.getBindings().flatMap(({ bindings }) => bindings.filter((b) => b.isNodeUniformsGroup && !b.groupNode?.shared));
    const { geometry } = object, thing = object.object as Object3D & { instanceMatrix?: unknown; instanceColor?: unknown };
    this.attributes = [...new Set([...object.getAttributes(), ...(geometry.index ? [geometry.index] : [])].map((a) => (a as Attribute).data ?? a))];
    for (const [name, value] of Object.entries(geometry.attributes)) {
      this.names.push(name);
      this.values.push(value);
    }
    this.names.push('');
    this.values.push(geometry.index);
    this.instances = thing.instanceMatrix;
    this.colors = thing.instanceColor;
    const { dispose } = object;
    object.dispose = () => {
      if (!this.gone && --kind.users === 0) unused();
      this.gone = true;
      dispose.call(object);
    };
  }

  /** Same arrays as before? */
  same(): boolean {
    const { geometry } = this.object, { attributes } = geometry, thing = this.object.object as Object3D & { instanceMatrix?: unknown; instanceColor?: unknown }, last = this.names.length - 1;
    if (thing.instanceMatrix !== this.instances || thing.instanceColor !== this.colors || geometry.index !== this.values[last]) return false;
    for (let i = 0; i < last; i++) if ((attributes as Record<string, unknown>)[this.names[i]!] !== this.values[i]) return false;
    return true;
  }

  sum(): number {
    let sum = 0;
    for (let i = 0; i < this.attributes.length; i++) sum += this.attributes[i]!.version;
    return sum;
  }
}

/**
 * Drawing without looking everything up again. For every thing in every picture three.js 0.188 asks all values of its shader, compares
 * all its textures and buffers and its whole material, as soon as the material is written in TSL, and all of ours are. That was two thirds of its time.
 * Here every kind of thing is looked at once in a pass, and what many kinds share only once for all of them. A single thing sends its own
 * numbers when it moved and its own arrays when they were written; only new shaders, materials, textures and arrays take the long way.
 * Works in WebGPU and WebGL2, and nothing has to be marked as static.
 */
export class QuickDraw {
  /** Things drawn the short and the long way since the last `count()`. */
  #short = 0;
  #long = 0;
  /** For comparisons; false = everything takes the long way. */
  on = true;
  readonly #inside: Insides;
  readonly #known = new WeakMap<object, Known[]>();
  readonly #kinds = new WeakMap<ShaderState, Kind[]>();
  readonly #shared = new WeakMap<object, Once<unknown>>();
  #ready: RenderObject | undefined;

  private constructor(inside: Insides) {
    this.#inside = inside;
    const pipelines = inside._pipelines!, ready = pipelines.isReady!;
    // The last question before a drawing, and the only one that names the record.
    pipelines.isReady = (object) => {
      const yes = ready.call(pipelines, object);
      this.#ready = yes ? object : undefined;
      return yes;
    };
  }

  /** Undefined = another three.js, whose insides look different. */
  static of(inside: Insides): QuickDraw | undefined {
    const { backend, _nodes: nodes, _pipelines: pipelines, _textures: textures, _attributes: attributes, _geometries: geometries } = inside;
    if (!backend?.draw || !backend.updateBinding || !geometries?.updateForRender || !nodes?.updateGroup || !nodes.nodeFrame || !nodes.getNodeFrameForRender || !nodes.getCacheKey || !pipelines?.isReady || !textures || !attributes || attributes.disposeVersion === undefined) return undefined;
    return new QuickDraw(inside);
  }

  /** Share of the things that took the short way since the last call. */
  count(): number {
    const share = this.#short / Math.max(1, this.#short + this.#long);
    this.#short = this.#long = 0;
    return share;
  }

  /** Draws it the short way if that is right; false = it must take the long one. */
  draw(object: Object3D, material: Look, camera: unknown, lights: unknown, group: unknown, pass: string | undefined): boolean {
    const inside = this.#inside, known = this.on && !inside._currentRenderBundle ? this.#find(object, material, lights, pass) : undefined;
    if (!known || !this.#tries(known, object)) {
      this.#ready = undefined;
      this.#long++;
      return false;
    }
    const o = known.object;
    o.camera = camera;
    o.group = group;
    o.drawRange = o.geometry.drawRange;
    inside.backend!.draw(o, inside.info);
    this.#short++;
    return true;
  }

  /** After the long way: remember what it is like now. */
  drawn(object: Object3D, material: Look, lights: unknown, pass: string | undefined): void {
    const ready = this.#ready, inside = this.#inside, { getNodeFrameForRender } = inside._nodes!;
    this.#ready = undefined;
    if (!this.on || !ready || ready.object !== object || (object as { isSkinnedMesh?: boolean }).isSkinnedMesh || (object as { isBatchedMesh?: boolean }).isBatchedMesh || (object as { morphTargetInfluences?: unknown }).morphTargetInfluences) return;
    let known = this.#find(object, material, lights, pass);
    if (!known || known.object !== ready || known.gone || !known.same()) {
      const list = this.#known.get(object) ?? [], frame = getNodeFrameForRender!.call(inside._nodes, ready);
      // Records of passes and materials that are gone go with them.
      const rest = list.filter((k) => k !== known && !k.gone);
      const kind = this.#kind(ready, pass ?? null, frame), kinds = this.#kinds.get(ready.getNodeBuilderState())!;
      known = new Known(ready, kind, () => kinds.splice(kinds.indexOf(kind), 1));
      rest.push(known);
      this.#known.set(object, rest);
    }
    const { kind } = known;
    if (kind.restless) return;
    kind.sent();
    if (kind.render !== stretchOf(inside)) kind.look(ready, inside);
    known.age = kind.age;
    known.numbers = kind.numbers;
    known.disposals = inside._attributes!.disposeVersion!;
    known.versions = known.sum();
    known.receive = object.receiveShadow;
    known.place.set(object.matrixWorld.elements);
    if (kind.asks.length) this.#ask(known);
  }

  #find(object: Object3D, material: Look, lights: unknown, pass: string | undefined): Known | undefined {
    const list = this.#known.get(object), { _currentRenderContext: context, _currentSourceMaterial: source } = this.#inside;
    if (list) for (let i = 0; i < list.length; i++) {
      const k = list[i]!, o = k.object;
      if (o.context === context && o.material === material && k.kind.source === (source ?? null) && o.lightsNode === lights && k.kind.pass === (pass ?? null)) return k;
    }
    return undefined;
  }

  /** Should it ever go wrong, the pictures after this one are drawn the long way: slower, but there. */
  #tries(known: Known, object: Object3D): boolean {
    try {
      return this.#bring(known, object);
    } catch (error) {
      this.on = false;
      throw error;
    }
  }

  /** Sends what is new about this thing; false = that is too much for the short way. */
  #bring(known: Known, object: Object3D): boolean {
    const { kind, place } = known, inside = this.#inside, o = known.object;
    if (known.gone || kind.restless || known.disposals !== inside._attributes!.disposeVersion || known.receive !== object.receiveShadow) return false;
    if (o.geometry !== (object as Object3D & { geometry: BufferGeometry }).geometry || !known.same()) return false;
    // Another of its kind has already found that the shader is an old one.
    if (known.age !== kind.age) return false;
    if (kind.render !== stretchOf(inside) && !kind.refresh(o, inside)) return false;
    // Shadow maps are drawn in between, and anything may happen there.
    if (known.gone || known.age !== kind.age) return false;
    const { elements } = object.matrixWorld;
    let moved = known.numbers !== kind.numbers;
    for (let i = 0; i < 16; i++) if (elements[i] !== place[i]) {
      place[i] = elements[i]!;
      moved = true;
    }
    if (kind.asks.length && this.#ask(known)) moved = true;
    if (moved) this.#send(known);
    const versions = known.sum();
    if (versions !== known.versions) {
      known.versions = versions;
      inside._geometries!.updateForRender!(o);
    }
    return true;
  }

  /** Its own numbers, all of them: the nodes that hold them serve many things in turn. */
  #send(known: Known): void {
    const { kind, object } = known, inside = this.#inside, frame = inside._nodes!.getNodeFrameForRender!(object);
    known.numbers = kind.numbers;
    for (const node of kind.each) {
      node.updateReference(frame);
      node.update(frame);
    }
    for (const b of known.groups) {
      if (b.update()) inside.backend!.updateBinding!(b);
      if (b.updateRanges?.length) b.clearUpdateRanges!();
    }
  }

  /** Asks what depends on the thing itself; true = something is different. */
  #ask({ kind, object, own }: Known): boolean {
    const frame = this.#inside._nodes!.getNodeFrameForRender!(object);
    own.begin();
    for (const node of kind.asks) {
      node.updateReference(frame);
      node.update(frame);
      own.spread(node.value);
    }
    return own.changed;
  }

  readonly #once = <T extends object>(what: T): Once<T> => {
    let one = this.#shared.get(what) as Once<T> | undefined;
    if (!one) this.#shared.set(what, (one = new Once(what)));
    return one;
  };

  #kind(object: RenderObject, pass: string | null, frame: Frame): Kind {
    const state = object.getNodeBuilderState(), source = this.#inside._currentSourceMaterial ?? null;
    let list = this.#kinds.get(state);
    if (!list) this.#kinds.set(state, (list = []));
    let kind = list.find((k) => k.material === object.material && k.source === source && k.pass === pass && k.context === object.context);
    if (!kind) list.push((kind = new Kind(object, source, pass, frame, this.#once)));
    return kind;
  }
}

/** Asks a value once and watches what it looks at. */
function whatItReads(node: ShaderNode, frame: Frame): { thing: boolean; camera: boolean } {
  const read = { thing: false, camera: false };
  const watched = Object.create(frame, {
    object: { get: () => ((read.thing = true), frame.object) },
    camera: { get: () => ((read.camera = true), frame.camera) },
  }) as Frame;
  node.updateReference(watched);
  node.update(watched);
  return read;
}
