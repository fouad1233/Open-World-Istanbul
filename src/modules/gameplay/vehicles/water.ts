import type RAPIER from '@dimforge/rapier3d-compat';
import type { Point3, VehicleDef, WaterService } from '@contracts';
import { approach, clamp } from '@core';
import { turn, type Quat } from './quat.ts';

const G = 9.81;
/** Seconds a closed car floats before the cabin is full. */
const FLOATS = 7;
/** A full car still pushes away this share of its weight: it sinks slowly, nose first. */
const FULL_LIFT = 0.72;

/** A road vehicle that fell into the sea: it bobs, fills up and goes down. */
export class Flood {
  /** 0..1 share of the body under water. */
  submerged = 0;
  /** 0 = dry inside, 1 = full. */
  filled = 0;
  drowned = false;
  readonly #corners: Array<[x: number, z: number]>;
  readonly #height: number;
  readonly #mass: number;
  readonly #seconds: number;
  readonly #size: number;
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  readonly #arm: Point3 = { x: 0, y: 0, z: 0 };
  readonly #force: Point3 = { x: 0, y: 0, z: 0 };
  readonly #v: Point3 = { x: 0, y: 0, z: 0 };
  readonly #q: Quat = { x: 0, y: 0, z: 0, w: 1 };

  constructor(def: VehicleDef) {
    const { length, width, height } = def.dimensions, open = def.kind === 'bike' || def.kind === 'bicycle';
    this.#corners = [[-width * 0.4, -length * 0.38], [width * 0.4, -length * 0.38], [-width * 0.4, length * 0.38], [width * 0.4, length * 0.38]];
    this.#height = Math.max(0.6, height * 0.75);
    this.#mass = def.physics.mass;
    this.#size = length;
    this.#seconds = open ? 0.8 : FLOATS * Math.min(2, Math.sqrt(length / 4.4));
  }

  /** Forces of one step. Returns true in the step in which the engine drowns. */
  step(body: RAPIER.RigidBody, water: WaterService | undefined, dt: number): boolean {
    const at = body.translation(this.#at as RAPIER.Vector);
    if (at.y > 2.5) return this.dry(dt);
    const q = body.rotation(this.#q as RAPIER.Quaternion), { x, y, z } = at, weight = this.#mass * G, lift = 1.9 - (1.9 - FULL_LIFT) * this.filled;
    let wet = 0;
    for (const [cx, cz] of this.#corners) {
      const arm = turn(q, cx, 0, cz, this.#arm), px = x + arm.x, py = y + arm.y, pz = z + arm.z;
      const depth = clamp(((water?.heightAt(px, pz) ?? 0) - py) / this.#height, 0, 1);
      if (depth === 0) continue;
      wet += depth / 4;
      const v = body.velocityAtPoint(set(this.#arm, px, py, pz) as RAPIER.Vector, this.#v as RAPIER.Vector), drag = (this.#mass / 4) * depth;
      // The engine is heavy: the front goes down first.
      const share = cz < 0 ? 0.25 - 0.045 * this.filled : 0.25 + 0.045 * this.filled;
      const f = set(this.#force, -v.x * drag * 0.9 * dt, (weight * share * lift * depth - v.y * drag * 2.4) * dt, -v.z * drag * 0.9 * dt);
      body.applyImpulseAtPoint(f as RAPIER.Vector, this.#arm as RAPIER.Vector, true);
    }
    this.submerged = wet;
    if (wet > 0.3) this.filled = approach(this.filled, 1, (wet * dt) / this.#seconds);
    if (wet < 0.45 || this.drowned || this.filled < 0.18) return false;
    this.drowned = true;
    return true;
  }

  /** One step on land: the water runs out. */
  dry(dt: number): false {
    this.submerged = 0;
    this.filled = approach(this.filled, 0, dt / 20);
    return false;
  }

  /** Deep enough that nobody sees or needs it any more. */
  get gone(): boolean {
    return this.#at.y < -14 - this.#size;
  }
}

function set(p: Point3, x: number, y: number, z: number): Point3 {
  p.x = x;
  p.y = y;
  p.z = z;
  return p;
}
