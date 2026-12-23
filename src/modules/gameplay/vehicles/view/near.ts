import { BufferAttribute, BufferGeometry, Mesh, type Object3D, type SkinnedMesh } from 'three/webgpu';
import type { Point3 } from '@contracts';
import type { VehicleModel } from '@contracts/ext/vehicles.ts';
import type { Mat } from '@kit/model/matrix.ts';
import { classMaterial } from '@kit/render/index.ts';
import type { VehicleActor } from '../actor.ts';
import { twoWheeled } from '../body.ts';
import type { Dent } from '../crashes.ts';
import { glassOf, restMatrices } from '../model-parts.ts';
import { bend, blacken, blowOf, type Blow } from './dents.ts';
import { lampGeometry, lampMaterial, lampState, type LampState } from './lamp-material.ts';

/** Turns of the steering wheel for one turn of the front wheels. */
const STEERING_RATIO = 13;
/** Turns of the pedals for one turn of the rear wheel. */
const PEDAL_RATIO = 0.4;
/** A burnt-out vehicle lies this much lower: its springs and tyres are gone. */
const SUNK = 0.2;

interface Wheel { node: Object3D; y: number; steers: boolean; spin: number }

/** A mesh whose vertices are its own because they were bent. */
interface Bent { mesh: Mesh; shared: BufferGeometry; own: BufferGeometry; frames: readonly Mat[] | undefined }

/** One vehicle close up: turning wheels, doors, steering wheel, lamps, dents. */
export class NearView {
  readonly lamps: LampState = lampState();
  readonly #v: VehicleActor;
  readonly #model: VehicleModel;
  readonly #wheels: Wheel[] = [];
  readonly #steering: Object3D | undefined;
  /** Pedals of a bicycle; they stand still while it rolls. */
  readonly #crank: Object3D | undefined;
  readonly #rest = new Map<string, { x: number; y: number; z: number }>();
  readonly #lampMesh: Mesh | null = null;
  readonly #bent: Bent[] = [];
  readonly #hidden = new Set<Object3D>();
  #frames: Map<string, Mat> | null = null;

  constructor(v: VehicleActor, model: VehicleModel) {
    this.#v = v;
    this.#model = model;
    const own = 'gears' in v.def.physics;
    if (own) {
      for (const w of v.def.wheels) {
        const node = v.model.node(w.node);
        if (!node) continue;
        node.rotation.order = 'YXZ';
        // The front wheel of a two-wheeler hangs in the fork and turns with it.
        this.#wheels.push({ node, y: node.position.y, steers: w.steer && node.parent?.name !== 'steering', spin: 0 });
      }
      this.#steering = v.model.node('steering');
      this.#crank = v.model.node('crank');
    }
    for (const part of v.doors.parts) {
      const node = v.model.node(part);
      if (node) this.#rest.set(part, { x: node.rotation.x, y: node.rotation.y, z: node.rotation.z });
    }
    if (model.lampMesh) {
      const mesh = new Mesh(lampGeometry(new BufferGeometry(), model.lampMesh), lampMaterial(false));
      mesh.name = 'lamps';
      mesh.userData.lamps = this.lamps;
      mesh.matrixAutoUpdate = false;
      v.model.root.add(mesh);
      this.#lampMesh = mesh;
    }
  }

  /** Wheels, steering wheel and doors. `across` and `surge` = acceleration in the frame of the vehicle. */
  update(dt: number, across: number, surge: number): void {
    const v = this.#v, states = v.wheels, wrecked = v.wreck >= 0;
    let steer = 0;
    for (let i = 0; i < this.#wheels.length; i++) {
      const w = this.#wheels[i]!, s = states?.[i], def = v.def.wheels[i]!;
      if (s) {
        w.spin = s.spin;
        w.node.position.y = w.y + s.lift;
      } else {
        w.spin += v.motion.rolled / def.radius;
        w.node.position.y = w.y + (wrecked ? SUNK : 0);
      }
      const turn = s ? s.steer : def.steer ? v.motion.steer : 0;
      if (def.steer) steer = turn;
      w.node.rotation.set(-w.spin % (Math.PI * 2), w.steers ? turn : 0, 0);
    }
    if (this.#crank && (v.mode === 'kinematic' || v.controls.throttle > 0.05)) this.#crank.rotation.x -= ((v.speed * dt) / v.def.wheels.at(-1)!.radius) * PEDAL_RATIO;
    if (this.#steering) {
      if (twoWheeled(v.def)) this.#steering.rotation.y = steer;
      else this.#steering.rotation.z = steer * STEERING_RATIO;
    }
    v.doors.update(dt, across, surge, this.#move);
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
    for (const b of this.#own()) {
      const g = b.own, p = g.attributes.position as BufferAttribute, n = g.attributes.normal as BufferAttribute;
      const moved = bend(p.array as Float32Array, n.array as Float32Array, b.shared.attributes.position!.array as Float32Array, blow, 0.16 * height, b.frames, g.attributes.skinIndex?.array, 4);
      if (moved) p.needsUpdate = n.needsUpdate = true;
    }
    if (d.force > 4) this.#breakLamps(d.at, blow.radius * 0.8);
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

  /** Glass that belongs to a node of the model; false = there is none or it is broken already. */
  breakGlass(node: string): boolean {
    const pane = this.#v.model.node(glassOf(node));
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
    for (const n of this.#model.data.nodes) if (n.meshes.glass) this.breakGlass(n.parent ?? 'root');
  }

  mend(): void {
    this.#drop();
    for (const o of this.#hidden) o.traverse((c) => (c.visible = true));
    this.#hidden.clear();
    if (this.#lampMesh && this.#model.lampMesh) this.#lampMesh.geometry.setAttribute('color', new BufferAttribute(this.#model.lampMesh.colors, 4, true));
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

  /** Copies of the geometries, made at the first damage. Glass stays shared: it breaks as a whole. */
  #own(): readonly Bent[] {
    if (this.#bent.length) return this.#bent;
    const frames = (this.#frames ??= restMatrices(this.#model.data.nodes)), glass = classMaterial('glass');
    this.#v.model.root.traverse((o) => {
      const mesh = o as SkinnedMesh;
      if (!mesh.isMesh || mesh === this.#lampMesh || mesh.material === glass || (mesh as { isInstancedMesh?: boolean }).isInstancedMesh) return;
      const shared = mesh.geometry, own = new BufferGeometry();
      for (const [name, a] of Object.entries(shared.attributes)) own.setAttribute(name, name === 'position' || name === 'normal' ? (a as BufferAttribute).clone() : a);
      own.setIndex(shared.index);
      own.boundingSphere = shared.boundingSphere?.clone() ?? null;
      mesh.geometry = own;
      const list = mesh.isSkinnedMesh ? mesh.skeleton.bones.map((bone) => frames.get(bone.name) ?? frames.get('root')!) : undefined;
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
