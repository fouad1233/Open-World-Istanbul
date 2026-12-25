import RAPIER from '@dimforge/rapier3d-compat';
import type { ColliderShape, ContactEvent, EntityRef, Logger, PhysicsLayer, PhysicsService, Point3, RayHit, RayOptions, Unsubscribe, Vec3 } from '@contracts';
import { ContactHub } from './contacts.ts';
import { layerGroups, layerOfGroups, queryGroups } from './layers.ts';
import { RunOver } from './run-over.ts';
import { SafetyNet, type GroundInfo, type NetBody } from './safety-net.ts';
import { shapeDesc, staticDescs } from './shapes.ts';

const GRAVITY = -9.81;
/** kg/m³ of a body without a mass of its own: furniture, crates, bins. Water is 1000. */
const DEFAULT_DENSITY = 250;
const STATIC_FRICTION = 0.8;
const BODY_FRICTION = 0.6;
const FLOOR_SEARCH = 100;
const IDENTITY = { x: 0, y: 0, z: 0, w: 1 };

interface BodyRecord extends NetBody {
  owner: EntityRef | null;
  layer: PhysicsLayer;
  underground: boolean;
}

/** One Rapier world behind the `physics` contract. Create it after `await RAPIER.init()`. */
export class PhysicsSystem implements PhysicsService {
  readonly rapier = RAPIER;
  readonly world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
  /** Milliseconds of the last steps, smoothed. */
  stepMs = 0;

  readonly #log: Logger;
  readonly #records = new Map<number, BodyRecord>();
  /** Same records as an array for the safety net, which walks a few per step. */
  #list: BodyRecord[] = [];
  readonly #bodiesOf = new Map<EntityRef, RAPIER.RigidBody[]>();
  readonly #runOver = new RunOver();
  readonly #contacts: ContactHub;
  readonly #net: SafetyNet;
  readonly #ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  readonly #ball = new RAPIER.Ball(1);
  /** Rapier's search tree learns about new colliders only during a step. */
  #stale = false;
  #disposed = false;

  constructor(log: Logger) {
    this.#log = log;
    // After every step Rapier 0.21 looks through all bodies and colliders for parts of soft bodies. There are none here, and
    // with a city full of colliders the search takes longer than the step itself.
    this.world.mapNewSoftBodies = () => undefined;
    this.#contacts = new ContactHub((c) => this.ownerOf(c), this.#runOver, (error) => log.error('contact handler failed:', error));
    this.#net = new SafetyNet((body, at) => this.#hasFloor(body, at));
  }

  get bodyCount(): number {
    return this.#records.size;
  }

  get rescued(): number {
    return this.#net.rescued;
  }

  groups(layer: PhysicsLayer): number {
    return layerGroups(layer);
  }

  /* ---------------------------------------------------------------- static world */

  addStatic(shapes: readonly ColliderShape[], { position, yaw }: { position: Vec3; yaw: number }, layer: PhysicsLayer = 'static'): Unsubscribe {
    const colliders = staticDescs(shapes, position, yaw).map((desc) =>
      this.world.createCollider(desc.setCollisionGroups(layerGroups(layer)).setFriction(STATIC_FRICTION).setSensor(layer === 'sensor')));
    this.#stale = true;
    return () => {
      if (this.#disposed) return;
      for (const c of colliders) if (c.isValid()) this.world.removeCollider(c, true);
      colliders.length = 0;
    };
  }

  /* ---------------------------------------------------------------- bodies */

  createBody(
    desc: RAPIER.RigidBodyDesc, shapes: readonly ColliderShape[],
    opts: { layer: PhysicsLayer; owner?: EntityRef; density?: number; friction?: number; restitution?: number },
  ): RAPIER.RigidBody {
    // A plain `setAdditionalMass` is spread over the shapes, so that the body also gets their inertia.
    const spread = desc.massOnly && desc.mass > 0 && opts.density === undefined ? desc.mass : 0;
    const own = !desc.massOnly && desc.mass > 0;
    if (spread) desc.setAdditionalMass(0);
    const body = this.world.createRigidBody(desc);
    if (spread) desc.setAdditionalMass(spread);

    const dynamic = body.isDynamic(), groups = layerGroups(opts.layer);
    let volume = 0;
    for (const shape of shapes) {
      const d = shapeDesc(shape, dynamic);
      if (!d) continue;
      d.setCollisionGroups(groups).setFriction(opts.friction ?? BODY_FRICTION).setRestitution(opts.restitution ?? 0);
      d.setSensor(opts.layer === 'sensor').setDensity(opts.density ?? (own ? 0 : DEFAULT_DENSITY));
      volume += this.world.createCollider(d, body).volume();
    }
    if (spread && volume > 0) for (let i = 0; i < body.numColliders(); i++) body.collider(i).setDensity(spread / volume);
    else if (spread) body.setAdditionalMass(spread, false);
    body.recomputeMassPropertiesFromColliders();
    this.#contacts.watch(body, 1 / 60);
    if (opts.layer === 'character') for (let i = 0; i < body.numColliders(); i++) this.#runOver.watch(body.collider(i));

    const { x, y, z } = body.translation();
    const record: BodyRecord = { body, owner: opts.owner ?? null, layer: opts.layer, underground: false, home: { x, y, z }, waiting: false };
    this.#records.set(body.handle, record);
    this.#list.push(record);
    if (opts.owner) {
      const all = this.#bodiesOf.get(opts.owner);
      if (all) all.push(body);
      else this.#bodiesOf.set(opts.owner, [body]);
    }
    this.#stale = true;
    return body;
  }

  removeBody(body: RAPIER.RigidBody): void {
    const record = this.#records.get(body.handle);
    if (this.#disposed || !record || record.body !== body) return;
    this.#records.delete(body.handle);
    const at = this.#list.indexOf(record), last = this.#list.pop()!;
    if (last !== record) this.#list[at] = last;
    if (record.owner) {
      const rest = this.#bodiesOf.get(record.owner)!.filter((b) => b !== body);
      if (rest.length) this.#bodiesOf.set(record.owner, rest);
      else this.#bodiesOf.delete(record.owner);
    }
    this.world.removeRigidBody(body);
  }

  setLayer(body: RAPIER.RigidBody, layer: PhysicsLayer): void {
    this.#regroup(body, (r) => (r.layer = layer));
  }

  setUnderground(body: RAPIER.RigidBody, underground: boolean): void {
    if (this.isUnderground(body) !== underground) this.#regroup(body, (r) => (r.underground = underground));
  }

  isUnderground(body: RAPIER.RigidBody): boolean {
    return this.#records.get(body.handle)?.underground ?? false;
  }

  groupsOf(body: RAPIER.RigidBody): number {
    const r = this.#records.get(body.handle);
    return r ? layerGroups(r.layer, r.underground) : queryGroups();
  }

  #regroup(body: RAPIER.RigidBody, change: (record: BodyRecord) => void): void {
    const record = this.#records.get(body.handle);
    if (!record) return;
    change(record);
    const groups = layerGroups(record.layer, record.underground);
    for (let i = 0; i < body.numColliders(); i++) body.collider(i).setCollisionGroups(groups);
    // Asleep it would keep resting on something it no longer touches.
    if (body.isDynamic()) body.wakeUp();
  }

  ownerOf(collider: RAPIER.Collider): EntityRef | null {
    const body = collider.parent();
    return body ? (this.#records.get(body.handle)?.owner ?? null) : null;
  }

  layerOf(collider: RAPIER.Collider): PhysicsLayer {
    return layerOfGroups(collider.collisionGroups());
  }

  /* ---------------------------------------------------------------- questions */

  raycast(origin: Point3, direction: Point3, maxDistance: number, opts: RayOptions = {}): RayHit | null {
    const l = Math.hypot(direction.x, direction.y, direction.z);
    if (!(l > 0) || !(maxDistance > 0)) return null;
    this.refresh();
    const { origin: o, dir: d } = this.#ray;
    [o.x, o.y, o.z, d.x, d.y, d.z] = [origin.x, origin.y, origin.z, direction.x / l, direction.y / l, direction.z / l];

    let body: RAPIER.RigidBody | undefined, not: ((c: RAPIER.Collider) => boolean) | undefined;
    if (opts.ignore instanceof RAPIER.RigidBody) body = opts.ignore;
    else if (opts.ignore) {
      const own = this.#bodiesOf.get(opts.ignore);
      if (own?.length === 1) body = own[0];
      else if (own) not = (c) => !own.includes(c.parent()!);
    }
    const hit = this.world.castRayAndGetNormal(this.#ray, maxDistance, true, sensorFlag(opts.layers), queryGroups(opts.layers), undefined, body, not);
    if (!hit) return null;
    const t = hit.timeOfImpact, n = hit.normal, entity = this.ownerOf(hit.collider);
    return {
      point: [o.x + d.x * t, o.y + d.y * t, o.z + d.z * t], normal: [n.x, n.y, n.z], distance: t, collider: hit.collider,
      ...(entity ? { entity } : {}),
    };
  }

  overlapSphere(center: Point3, radius: number, layers?: readonly PhysicsLayer[]): readonly RAPIER.Collider[] {
    this.refresh();
    const out: RAPIER.Collider[] = [];
    this.#ball.radius = radius;
    this.world.intersectionsWithShape(center, IDENTITY, this.#ball, (c) => {
      out.push(c);
      return true;
    }, sensorFlag(layers), queryGroups(layers));
    return out;
  }

  onContact(handler: (contact: ContactEvent) => void): Unsubscribe {
    return this.#contacts.on(handler);
  }

  /** A step of zero seconds: moves nothing, but makes colliders added since the last step visible to queries. */
  refresh(): void {
    if (!this.#stale) return;
    this.#stale = false;
    const dt = this.world.timestep;
    this.world.timestep = 0;
    this.world.step(undefined, this.#runOver.hooks);
    this.world.timestep = dt;
  }

  #hasFloor(body: RAPIER.RigidBody, at: Point3): boolean {
    const { origin: o, dir: d } = this.#ray;
    [o.x, o.y, o.z, d.x, d.y, d.z] = [at.x, at.y, at.z, 0, -1, 0];
    return this.world.castRay(this.#ray, FLOOR_SEARCH, true, RAPIER.QueryFilterFlags.EXCLUDE_DYNAMIC | RAPIER.QueryFilterFlags.EXCLUDE_SENSORS, this.groupsOf(body)) !== null;
  }

  /* ---------------------------------------------------------------- time */

  step(dt: number, ground?: GroundInfo): void {
    const t = performance.now();
    this.world.timestep = dt;
    this.#runOver.prepare(this.#list);
    this.world.step(this.#contacts.queue, this.#runOver.hooks);
    this.#stale = false;
    this.#net.check(this.#list, ground);
    this.stepMs += (performance.now() - t - this.stepMs) * 0.05;
    this.#contacts.dispatch(this.world, dt, (c) => this.layerOf(c) === 'vehicle');
  }

  dispose(): void {
    if (this.#disposed) return;
    this.#disposed = true;
    if (this.#net.rescued) this.#log.info(`${this.#net.rescued} bodies fell through the world and were put back`);
    this.#contacts.dispose();
    this.#records.clear();
    this.#bodiesOf.clear();
    this.#list = [];
    this.world.free();
  }
}

/** Rays and probes pass through trigger volumes unless the caller asks for them. */
function sensorFlag(layers?: readonly PhysicsLayer[]): RAPIER.QueryFilterFlags | undefined {
  return layers?.includes('sensor') ? undefined : RAPIER.QueryFilterFlags.EXCLUDE_SENSORS;
}
