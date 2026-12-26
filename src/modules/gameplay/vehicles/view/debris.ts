import type RAPIER from '@dimforge/rapier3d-compat';
import { Color, Group, Mesh, type BufferGeometry, type Scene } from 'three/webgpu';
import type { MeshData, PhysicsService, Point3, RenderClass } from '@contracts';
import type { VehicleModel } from '@contracts/ext/vehicles.ts';
import { meshGeometry } from '@kit/render/index.ts';
import type { VehicleActor } from '../actor.ts';
import { glassOf, restMatrices } from '../model-parts.ts';
import { turn } from '../quat.ts';
import { carMaterialFor } from './car-materials.ts';

/** Seconds a torn-off part lies around, and how many may at once. */
const LIES = 30, MOST = 16;

interface Piece { owner: VehicleActor; root: Group; body: RAPIER.RigidBody; geometries: BufferGeometry[]; age: number }

/** Doors and bonnets that came off: loose bodies with the paint of their car. */
export class Debris {
  readonly #scene: Scene;
  readonly #physics: PhysicsService;
  readonly #pieces: Piece[] = [];

  constructor(scene: Scene, physics: PhysicsService) {
    this.#scene = scene;
    this.#physics = physics;
  }

  /** `push` = extra velocity in m/s. The part must be hidden on the vehicle by the caller. */
  throw(v: VehicleActor, model: VehicleModel, part: string, push: Readonly<Point3>): void {
    const node = model.data.nodes.find((n) => n.name === part);
    if (!node) return;
    const root = new Group(), geometries: BufferGeometry[] = [], paint = v.colors.map((c) => new Color(c)), black = v.wreck >= 0;
    const [lo, hi] = [[1e9, 1e9, 1e9], [-1e9, -1e9, -1e9]] as [number[], number[]];
    const add = (cls: RenderClass, mesh: MeshData): void => {
      const geometry = meshGeometry(mesh), o = new Mesh(geometry, carMaterialFor(cls, false));
      o.userData.paint = black ? [new Color('#0c0b0a'), new Color('#0c0b0a')] : paint;
      o.castShadow = o.receiveShadow = cls !== 'glass';
      geometries.push(geometry);
      root.add(o);
      for (let i = 0; i < mesh.positions.length; i++) {
        lo[i % 3] = Math.min(lo[i % 3]!, mesh.positions[i]!);
        hi[i % 3] = Math.max(hi[i % 3]!, mesh.positions[i]!);
      }
    };
    for (const [cls, mesh] of Object.entries(node.meshes)) add(cls as RenderClass, mesh);
    const pane = black || v.model.node(glassOf(part))?.visible === false ? undefined : model.data.nodes.find((n) => n.name === glassOf(part))?.meshes.glass;
    if (pane) add('glass', pane);
    if (!geometries.length) return;

    const m = restMatrices(model.data.nodes).get(part)!, at = turn(v.turn, m[9]!, m[10]!, m[11]!, { x: 0, y: 0, z: 0 }), p = v.position, u = v.velocity;
    const { RigidBodyDesc } = this.#physics.rapier, half = [0, 1, 2].map((i) => Math.max(0.03, (hi[i]! - lo[i]!) / 2)) as [number, number, number];
    const desc = RigidBodyDesc.dynamic().setTranslation(p.x + at.x, p.y + at.y + 0.05, p.z + at.z).setRotation(v.turn).setAdditionalMass(18)
      .setLinvel(u.x * 0.8 + push.x, u.y + push.y, u.z * 0.8 + push.z).setAngvel({ x: push.z * 1.3, y: v.salt * 6 - 3, z: -push.x * 1.3 }).setAngularDamping(0.4);
    const body = this.#physics.createBody(desc, [{ shape: 'box', center: [(lo[0]! + hi[0]!) / 2, (lo[1]! + hi[1]!) / 2, (lo[2]! + hi[2]!) / 2], halfExtents: half }], { layer: 'prop', friction: 0.5, restitution: 0.15 });
    this.#scene.add(root);
    this.#pieces.push({ owner: v, root, body, geometries, age: 0 });
    if (this.#pieces.length > MOST) this.#remove(0);
  }

  /** The vehicle is whole again: its old parts disappear. */
  collect(v: VehicleActor): void {
    for (let i = this.#pieces.length - 1; i >= 0; i--) if (this.#pieces[i]!.owner === v) this.#remove(i);
  }

  update(dt: number): void {
    for (let i = this.#pieces.length - 1; i >= 0; i--) {
      const { root, body } = this.#pieces[i]!, p = this.#pieces[i]!;
      p.age += dt;
      if (p.age > LIES) {
        this.#remove(i);
        continue;
      }
      if (body.isSleeping()) continue;
      body.translation(root.position as unknown as RAPIER.Vector);
      const { x, y, z, w } = body.rotation(Q);
      root.quaternion.set(x, y, z, w);
    }
  }

  #remove(i: number): void {
    const [p] = this.#pieces.splice(i, 1);
    p!.root.removeFromParent();
    for (const g of p!.geometries) g.dispose();
    this.#physics.removeBody(p!.body);
  }

  dispose(): void {
    while (this.#pieces.length) this.#remove(0);
  }
}
const Q = { x: 0, y: 0, z: 0, w: 1 } as RAPIER.Quaternion;
