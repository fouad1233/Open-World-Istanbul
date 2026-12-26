import { BufferAttribute, BufferGeometry, Mesh, Vector2, type Object3D, type SkinnedMesh } from 'three/webgpu';
import type { Point3 } from '@contracts';
import type { VehicleModel } from '@contracts/ext/vehicles.ts';
import type { Mat } from '@kit/model/matrix.ts';
import { classMaterial } from '@kit/render/index.ts';
import type { VehicleActor } from '../actor.ts';
import { twoWheeled } from '../body.ts';
import type { Dent } from '../crashes.ts';
import { restMatrices } from '../model-parts.ts';
import { carMaterial } from './car-materials.ts';
import { bend, blacken, blowOf, type Blow } from './dents.ts';
import { lampGeometry, lampMaterial, lampState, type LampState } from './lamp-material.ts';
import { RidingLamps } from './riding-lamps.ts';

/** Turns of the steering wheel for one turn of the front wheels. */
const STEERING_RATIO = 13;
/** Turns of the pedals for one turn of the rear wheel. */
const PEDAL_RATIO = 0.4;
/** A burnt-out vehicle lies this much lower: its springs and tyres are gone. */
const SUNK = 0.2;

/** Nodes that keep their shape: a bent wheel would wobble. */
const STIFF = /^(wheel\.|steering|crank)/;
/** No dent is deeper: share of the height, and metres. */
const DEEP = 0.27, DEEPEST = 0.45;

interface Wheel { node: Object3D; /** Its place in `def.wheels`. */ at: number; y: number; steers: boolean; spin: number }

/** A mesh whose vertices are its own because they were bent. */
interface Bent { mesh: Mesh; shared: BufferGeometry; own: BufferGeometry; frames: ReadonlyArray<Mat | null> | undefined }

/** One vehicle close up: turning wheels, doors, steering wheel, lamps, dents. */
export class NearView {
  readonly lamps: LampState = lampState();
  readonly #v: VehicleActor;
  readonly #model: VehicleModel;
  readonly #wheels: Wheel[] = [];
  readonly #steering: Object3D | undefined;
  /** The first wheel that steers. */
  readonly #steered: number;
  /** Pedals of a bicycle; they stand still while it rolls. */
  readonly #crank: Object3D | undefined;
  readonly #rest = new Map<string, { x: number; y: number; z: number }>();
  readonly #lampMesh: Mesh | null = null;
  readonly #riding: RidingLamps | null = null;
  readonly #bent: Bent[] = [];
  readonly #hidden = new Set<Object3D>();
  #frames: Map<string, Mat> | null = null;
  readonly #painted: Mesh[] = [];
  #fine = false;

  constructor(v: VehicleActor, model: VehicleModel) {
    this.#v = v;
    this.#model = model;
    const own = 'gears' in v.def.physics;
    this.#steered = v.def.wheels.findIndex((w) => w.steer);
    if (own) {
      for (const [at, w] of v.def.wheels.entries()) {
        const node = v.model.node(w.node);
        if (!node) continue;
        node.rotation.order = 'YXZ';
        // The front wheel of a two-wheeler hangs in the fork and turns with it.
        this.#wheels.push({ node, at, y: node.position.y, steers: w.steer && node.parent?.name !== 'steering', spin: 0 });
      }
      this.#steering = v.model.node('steering');
      this.#crank = v.model.node('crank');
    }
    this.#dress();
    for (const part of v.doors.parts) {
      const node = v.model.node(part);
      if (node) this.#rest.set(part, { x: node.rotation.x, y: node.rotation.y, z: node.rotation.z });
    }
    if (model.lampMesh) {
      const mesh = new Mesh(lampGeometry(new BufferGeometry(), model.lampMesh), lampMaterial());
      mesh.name = 'lamps';
      mesh.userData.lamps = this.lamps;
      mesh.matrixAutoUpdate = false;
      v.model.root.add(mesh);
      this.#lampMesh = mesh;
      if (model.lampParts.length) {
        const own = new BufferAttribute(model.lampMesh.positions.slice(), 3);
        mesh.geometry.setAttribute('position', own);
        this.#riding = new RidingLamps(model, v.model.root, (name) => v.model.node(name), this.#restFrames(), own);
      }
    }
  }

  /** The surfaces of a vehicle instead of those of the city. Repeated parts keep theirs. */
  #dress(): void {
    const { def, salt } = this.#v, wear = new Vector2(def.kind === 'car' || def.kind === 'bike' ? 0.18 + salt * salt * 0.5 : 0.12, salt);
    const from = { solid: classMaterial('solid'), paint: classMaterial('paint'), glass: classMaterial('glass') };
    this.#v.model.root.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh || (mesh as { isInstancedMesh?: boolean }).isInstancedMesh) return;
      mesh.userData.wear = wear;
      if (mesh.material === from.solid) mesh.material = carMaterial('trim');
      else if (mesh.material === from.glass) mesh.material = carMaterial('glass');
      else if (mesh.material === from.paint) {
        mesh.material = carMaterial('plain');
        this.#painted.push(mesh);
      }
    });
  }

  /** Lacquer over flakes costs twice as much light work: only for vehicles within arm's reach of the eye. */
  refine(fine: boolean): void {
    if (fine === this.#fine) return;
    this.#fine = fine;
    for (const m of this.#painted) m.material = carMaterial(fine ? 'fine' : 'plain');
  }

  /** Wheels, steering wheel and doors. `across` and `surge` = acceleration in the frame of the vehicle. */
  update(dt: number, across: number, surge: number): void {
    const v = this.#v, states = v.wheels, wrecked = v.wreck >= 0;
    for (const w of this.#wheels) {
      const s = states?.[w.at], def = v.def.wheels[w.at]!;
      if (s) {
        w.spin = s.spin;
        w.node.position.y = w.y + s.lift;
      } else {
        w.spin += v.motion.rolled / def.radius;
        w.node.position.y = w.y + (wrecked ? SUNK : 0);
      }
      w.node.rotation.set(-w.spin % (Math.PI * 2), w.steers ? (s ? s.steer : v.motion.steer) : 0, 0);
    }
    const front = this.#steered, steer = front < 0 ? 0 : (states?.[front]?.steer ?? v.motion.steer);
    if (this.#crank && (v.mode === 'kinematic' || v.controls.throttle > 0.05)) this.#crank.rotation.x -= ((v.speed * dt) / v.def.wheels.at(-1)!.radius) * PEDAL_RATIO;
    if (this.#steering) {
      if (twoWheeled(v.def)) this.#steering.rotation.y = steer;
      else this.#steering.rotation.z = steer * STEERING_RATIO;
    }
    v.doors.update(dt, across, surge, this.#move);
    this.#riding?.update();
  }

  readonly #move = (part: string, angle: number): void => {
    const node = this.#v.model.node(part), rest = this.#rest.get(part);
    if (!node || !rest) return;
    if (part === 'bonnet') node.rotation.x = rest.x + angle * 0.9;
    else if (part === 'boot') node.rotation.x = rest.x - angle;
    else node.rotation.y = rest.y + (node.position.x > 0 ? angle : -angle);
  };

  /** Bends the metal around a blow. Costs up to a millisecond and makes the vertices of this copy its own. */
  dent(d: Dent): void {
    const { length, height } = this.#v.def.dimensions, blow: Blow = { at: d.at, way: d.way, ...blowOf(d.force, length) };
    const limit = Math.min(DEEPEST, height * DEEP);
    for (const b of this.#own()) {
      const g = b.own, p = g.attributes.position as BufferAttribute, n = g.attributes.normal as BufferAttribute;
      const moved = bend(p.array as Float32Array, n.array as Float32Array, b.shared.attributes.position!.array as Float32Array, blow, limit, b.frames, g.attributes.skinIndex?.array, 4);
      if (moved) p.needsUpdate = n.needsUpdate = true;
    }
    this.#bendLamps(blow, limit);
    if (d.force > 4) this.#breakLamps(d.at, blow.radius * 0.8);
  }

  #bendLamps(blow: Blow, limit: number): void {
    const g = this.#lampMesh?.geometry, model = this.#model.lampMesh;
    if (!g || !model) return;
    for (const [name, shared] of [['position', model.positions], ['normal', model.normals]] as const) if (g.attributes[name]!.array === shared) g.setAttribute(name, new BufferAttribute(shared.slice(), 3));
    const p = g.attributes.position as BufferAttribute, n = g.attributes.normal as BufferAttribute;
    if (bend(p.array as Float32Array, n.array as Float32Array, model.positions, blow, limit)) p.needsUpdate = n.needsUpdate = true;
  }

  #breakLamps(at: Readonly<Point3>, radius: number): void {
    const g = this.#lampMesh?.geometry;
    if (!g) return;
    const c = g.attributes.color as BufferAttribute;
    // The tint is shared with the model until something breaks.
    if (c.array === this.#model.lampMesh!.colors) g.setAttribute('color', new BufferAttribute((c.array as Uint8Array).slice(), 4, true));
    const own = g.attributes.color as BufferAttribute;
    blacken(own.array as Uint8Array, 0.06, g.attributes.position!.array as Float32Array, at, radius);
    own.needsUpdate = true;
  }

  /** `name` = node of the pane; false = there is none or it is broken already. */
  breakGlass(name: string): boolean {
    const pane = this.#v.model.node(name);
    if (!pane || this.#hidden.has(pane)) return false;
    pane.visible = false;
    this.#hidden.add(pane);
    return true;
  }

  hide(part: string): void {
    const node = this.#v.model.node(part);
    if (!node) return;
    node.visible = false;
    node.traverse((o) => (o.visible = false));
    this.#hidden.add(node);
  }

  /** Burnt out: everything black, no glass. */
  char(): void {
    for (const b of this.#own()) {
      const c = b.own.attributes.color as BufferAttribute | undefined;
      if (!(c?.array instanceof Uint8Array)) continue;
      const soot = c.array.slice();
      blacken(soot, 0.13);
      b.own.setAttribute('color', new BufferAttribute(soot, 4, true));
    }
    if (this.#lampMesh) this.#breakLamps({ x: 0, y: 0, z: 0 }, 1e3);
    for (const n of this.#model.data.nodes) if (n.meshes.glass) this.breakGlass(n.name);
  }

  mend(): void {
    this.#drop();
    for (const o of this.#hidden) o.traverse((c) => (c.visible = true));
    this.#hidden.clear();
    const g = this.#lampMesh?.geometry, model = this.#model.lampMesh;
    if (g && model) {
      g.setAttribute('color', new BufferAttribute(model.colors, 4, true));
      for (const [name, shared] of [['position', model.positions], ['normal', model.normals]] as const) {
        const a = g.attributes[name] as BufferAttribute;
        if (a.array !== shared) (a.array as Float32Array).set(shared);
        a.needsUpdate = true;
      }
      this.#riding?.reset();
    }
    for (const [part, r] of this.#rest) this.#v.model.node(part)?.rotation.set(r.x, r.y, r.z);
  }

  dispose(): void {
    this.#drop();
    this.#lampMesh?.geometry.dispose();
  }

  #drop(): void {
    for (const b of this.#bent) {
      b.mesh.geometry = b.shared;
      release(b);
    }
    this.#bent.length = 0;
  }

  #restFrames(): Map<string, Mat> {
    return (this.#frames ??= restMatrices(this.#model.data.nodes));
  }

  /** Copies of the geometries, made at the first damage. Glass stays shared: it breaks as a whole. */
  #own(): readonly Bent[] {
    if (this.#bent.length) return this.#bent;
    const frames = this.#restFrames(), glass = carMaterial('glass');
    this.#v.model.root.traverse((o) => {
      const mesh = o as SkinnedMesh;
      if (!mesh.isMesh || mesh === this.#lampMesh || mesh.material === glass || (mesh as { isInstancedMesh?: boolean }).isInstancedMesh) return;
      const shared = mesh.geometry, own = new BufferGeometry();
      for (const [name, a] of Object.entries(shared.attributes)) own.setAttribute(name, name === 'position' || name === 'normal' ? (a as BufferAttribute).clone() : a);
      own.setIndex(shared.index);
      own.boundingSphere = shared.boundingSphere?.clone() ?? null;
      mesh.geometry = own;
      const list = mesh.isSkinnedMesh ? mesh.skeleton.bones.map((bone) => (STIFF.test(bone.name) ? null : (frames.get(bone.name) ?? frames.get('root')!))) : undefined;
      this.#bent.push({ mesh, shared, own, frames: list });
    });
    return this.#bent;
  }
}

/** Frees only what this copy owns: disposing of a geometry would also throw the shared buffers off the GPU. */
function release({ own, shared }: Bent): void {
  for (const [name, a] of Object.entries(shared.attributes)) if (own.attributes[name] === a) own.deleteAttribute(name);
  own.setIndex(null);
  own.dispose();
}
