import type RAPIER from '@dimforge/rapier3d-compat';
import type { EntityRef, GameContext, ModelInstance, PhysicsService, Point3, Vec3, Vehicle } from '@contracts';
import type { ShipKind } from '@contracts/ext/ferries.ts';
import { clamp, damp } from '@core';
import type { ShipType } from '../sea/course.ts';
import type { Sailor } from '../sea/harbour.ts';
import type { Voyage } from '../sea/voyage.ts';

/** Vehicle for a ship type; the first one that exists. Without any it is drawn from the boat kit and cannot be steered. */
const FLEET: Record<ShipType, readonly string[]> = { vapur: ['ferry-classic'], tour: ['tour-boat'], motor: ['passenger-motor'], 'sea-bus': ['sea-bus', 'catamaran-ferry'], 'car-ferry': ['car-ferry'] };
/** Height of the deck where people come aboard, over the water. */
const DECK: Record<ShipType, number> = { vapur: 1.75, tour: 0.9, motor: 0.7, 'sea-bus': 1.5, 'car-ferry': 2.35 };

export interface Turn { x: number; y: number; z: number; w: number }

/** Small movement of a big ship on the waves. */
class Sway {
  y = 0;
  pitch = 0;
  roll = 0;

  update(ctx: GameContext, v: Voyage, dt: number): void {
    const water = ctx.services.tryGet('water');
    if (!water) return;
    const { x, z, yaw } = v.at, fx = -Math.sin(yaw), fz = -Math.cos(yaw), l = v.length * 0.35, b = v.beam * 0.35, soft = clamp(9 / v.beam, 0.12, 1);
    const f = water.heightAt(x + fx * l, z + fz * l), r = water.heightAt(x - fx * l, z - fz * l), s = water.heightAt(x - fz * b, z + fx * b), p = water.heightAt(x + fz * b, z - fx * b);
    this.y = damp(this.y, ((f + r + s + p) / 4) * soft, 0.9, dt);
    this.pitch = damp(this.pitch, Math.atan2(f - r, 2 * l) * soft, 0.8, dt);
    // Ships lean out of the turn a little.
    this.roll = damp(this.roll, Math.atan2(p - s, 2 * b) * soft * 0.6 - v.turning * v.v * 0.35, 0.7, dt);
  }
}

/** A ship near the player: a vehicle of the catalogue, or a body of our own for those that have none. */
export class Vessel implements EntityRef {
  id = 0;
  readonly kind = 'vehicle';
  readonly tags: ReadonlySet<string>;
  readonly alive = true;
  readonly sailor: Sailor;
  readonly vehicle: Vehicle | null;
  readonly deck: number;
  readonly turn: Turn = { x: 0, y: 0, z: 0, w: 1 };
  readonly #ctx: GameContext;
  readonly #sway = new Sway();
  readonly #before = pose();
  readonly #now = pose();
  readonly #shown = pose();
  readonly #velocity: Point3 = { x: 0, y: 0, z: 0 };
  #body: RAPIER.RigidBody | null = null;
  #physics: PhysicsService | null = null;
  #models: Array<{ instance: ModelInstance; shown: boolean }> = [];
  #frame = -1;
  #first = true;
  /** Seconds the horn still sounds. */
  #horn = 0;
  #hornSound: { stop(fade?: number): void } | null = null;

  constructor(ctx: GameContext, sailor: Sailor, vehicle: Vehicle | null) {
    this.#ctx = ctx;
    this.sailor = sailor;
    this.vehicle = vehicle;
    this.deck = sailor.line ? DECK[sailor.line.data.ship] : 6;
    this.tags = new Set(['ship', 'transit']);
    this.step(1 / 60);
  }

  static async create(ctx: GameContext, sailor: Sailor): Promise<Vessel> {
    const { services } = ctx, { at } = sailor, vehicles = services.get('vehicles'), type = sailor.line?.data.ship, id = type ? FLEET[type].find((v) => vehicles.catalogue.has(v) && !vehicles.broken?.has(v)) : undefined;
    if (id) return new Vessel(ctx, sailor, await vehicles.spawn(id, { position: [at.x, 0, at.z], yaw: at.yaw, mode: 'kinematic', tags: ['mission', 'transit'] }));
    const v = new Vessel(ctx, sailor, null), kind: ShipKind = sailor.kind ?? (type as ShipKind), look = kind === 'container' ? (sailor.length > 200 ? 2 : 1) + 2 * (sailor.voyage.name.length % 3) : Number(/\d+$/.exec(sailor.voyage.name)?.[0] ?? 0), jobs = services.tryGet('jobs'), models = services.tryGet('models'), render = services.tryGet('render');
    if (!jobs) return v;
    const far = await jobs.run('ferries/ship', { kind, look, lod: 1 }), near = await jobs.run('ferries/ship', { kind, look, lod: 0 });
    await jobs.main(() => {
      v.#physics = services.get('physics');
      v.#body = v.#physics.createBody(v.#physics.rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(at.x, 0, at.z), near.colliders, { layer: 'vehicle', owner: v, friction: 0.6 });
      if (models && render) for (const [i, data] of [near, far].entries()) {
        const instance = models.instantiate(`ferries/${kind}/${look}/${i}`, data);
        instance.root.visible = false;
        render.scene.add(instance.root);
        v.#models.push({ instance, shown: false });
      }
    });
    return v;
  }

  get voyage(): Voyage {
    return this.sailor.voyage;
  }
  /** What the player stands on: the vehicle, or this. */
  get platform(): EntityRef & { turn?: Readonly<Turn> } {
    return this.vehicle ?? this;
  }
  get model(): ModelInstance | null {
    return this.vehicle?.model ?? this.#models[0]?.instance ?? null;
  }
  get radius(): number {
    return this.sailor.length / 2;
  }
  get def(): { dimensions: { length: number; width: number; height: number }; kind: 'boat'; sound: { engine: string } } {
    return { dimensions: { length: this.sailor.length, width: this.sailor.beam, height: 14 }, kind: 'boat', sound: { engine: 'marine-diesel' } };
  }
  get velocity(): Readonly<Point3> {
    return this.vehicle?.velocity ?? this.#velocity;
  }
  get position(): Readonly<Point3> {
    if (this.vehicle) return this.vehicle.position;
    this.#show();
    return this.#shown.at;
  }
  get yaw(): number {
    if (this.vehicle) return this.vehicle.yaw;
    this.#show();
    return this.#shown.yaw;
  }

  #show(): void {
    const { time } = this.#ctx;
    if (this.#frame === time.frame) return;
    this.#frame = time.frame;
    const a = this.#before, b = this.#now, o = this.#shown, t = clamp(time.alpha, 0, 1);
    for (const k of ['x', 'y', 'z'] as const) o.at[k] = a.at[k] + (b.at[k] - a.at[k]) * t;
    o.yaw = a.yaw + wrap(b.yaw - a.yaw) * t;
    setTurn(this.turn, o.yaw, a.pitch + (b.pitch - a.pitch) * t, a.roll + (b.roll - a.roll) * t);
  }

  /** In every fixed step, after the voyage has moved. */
  step(dt: number): void {
    const { voyage: v, vehicle } = this;
    if (v.taken) return;
    this.#sway.update(this.#ctx, v, dt);
    const { x, z, yaw } = v.at, { y, pitch, roll } = this.#sway;
    if (vehicle) {
      if (vehicle.mode === 'kinematic') vehicle.place([x, y, z], yaw, [v.velocity.x, 0, v.velocity.z]);
      if (this.#horn > 0) vehicle.controls.horn = (this.#horn -= dt) > 0;
      return;
    }
    Object.assign(this.#before, { ...this.#now, at: { ...this.#now.at } });
    Object.assign(this.#now, { at: { x, y, z }, yaw, pitch, roll });
    if (this.#first) Object.assign(this.#before, { ...this.#now, at: { ...this.#now.at } });
    this.#first = false;
    this.#frame = -1;
    Object.assign(this.#velocity, { x: v.velocity.x, y: 0, z: v.velocity.z });
    if (this.#body) {
      const q = { x: 0, y: 0, z: 0, w: 1 };
      setTurn(q, yaw, pitch, roll);
      this.#body.setNextKinematicTranslation({ x, y, z });
      this.#body.setNextKinematicRotation(q);
    }
    if (this.#horn > 0 && (this.#horn -= dt) <= 0) this.#hornSound?.stop(0.4);
  }

  blow(seconds: number): void {
    this.#horn = seconds;
    if (!this.vehicle) this.#hornSound = this.#ctx.services.tryGet('audio')?.play('horn.ferry', { position: this.position, refDistance: 120 }) ?? null;
  }

  /** Every frame: picture and wake of ships that are no vehicles. */
  draw(eye: Readonly<Point3>): void {
    if (this.vehicle) return;
    const p = this.position, d = Math.hypot(p.x - eye.x, p.z - eye.z) - this.sailor.length / 2, level = d < 260 ? 0 : 1;
    for (const [i, m] of this.#models.entries()) {
      m.instance.root.visible = i === level;
      m.instance.root.position.set(p.x, p.y, p.z);
      m.instance.root.quaternion.set(this.turn.x, this.turn.y, this.turn.z, this.turn.w);
    }
    const v = this.voyage;
    if (v.v < 0.4) return;
    const course = Math.atan2(-v.velocity.x, -v.velocity.z), tip = this.sailor.beam * 2 - this.sailor.length * 0.46;
    this.#ctx.services.tryGet('water')?.addWake(900_000 + this.sailor.rank, { x: p.x + Math.sin(course) * tip, y: 0, z: p.z + Math.cos(course) * tip }, course, v.v, this.sailor.beam);
  }

  /** A point of the ship in the world of this frame. */
  toWorld(x: number, y: number, z: number, out: Point3): Point3 {
    const { position: p, turn } = this.platform;
    if (turn) rotate(turn, x, y, z, out);
    else Object.assign(out, { x, y, z });
    out.x += p.x;
    out.y += p.y;
    out.z += p.z;
    return out;
  }

  dispose(): void {
    this.#hornSound?.stop(0);
    if (this.vehicle) this.#ctx.services.get('vehicles').despawn(this.vehicle);
    if (this.#body) this.#physics?.removeBody(this.#body);
    for (const m of this.#models) {
      m.instance.root.removeFromParent();
      m.instance.dispose();
    }
    this.#models = [];
  }
}

const pose = (): { at: Point3; yaw: number; pitch: number; roll: number } => ({ at: { x: 0, y: 0, z: 0 }, yaw: 0, pitch: 0, roll: 0 });
const wrap = (a: number): number => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

function setTurn(q: Turn, yaw: number, pitch: number, roll: number): void {
  const cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cx = Math.cos(pitch / 2), sx = Math.sin(pitch / 2), cz = Math.cos(roll / 2), sz = Math.sin(roll / 2);
  q.x = cy * sx * cz + sy * cx * sz;
  q.y = sy * cx * cz - cy * sx * sz;
  q.z = cy * cx * sz - sy * sx * cz;
  q.w = cy * cx * cz + sy * sx * sz;
}

export function rotate(q: Readonly<Turn>, x: number, y: number, z: number, out: Point3): Point3 {
  const ix = q.w * x + q.y * z - q.z * y, iy = q.w * y + q.z * x - q.x * z, iz = q.w * z + q.x * y - q.y * x, iw = -q.x * x - q.y * y - q.z * z;
  out.x = ix * q.w - iw * q.x - iy * q.z + iz * q.y;
  out.y = iy * q.w - iw * q.y - iz * q.x + ix * q.z;
  out.z = iz * q.w - iw * q.z - ix * q.y + iy * q.x;
  return out;
}
export type { Vec3 };
