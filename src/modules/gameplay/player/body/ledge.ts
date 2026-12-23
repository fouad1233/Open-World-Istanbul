/** Walls that are too high for a step and low enough for the arms. */
import type { Point3 } from '@contracts';
import { smoothstep } from '@core';
import type { Walker } from './walker.ts';

export interface Ledge {
  /** Feet after the climb. */
  to: Point3;
  height: number;
  /** Towards the wall. */
  x: number;
  z: number;
}

/** How far away the wall may be. */
const REACH = 0.65;
const HAND = 0.12;
const WALKABLE = 0.7;

/**
 * Edge in front of the body, at most `reach` metres above the feet. (x, z) is a unit vector.
 * The feet end a hand's breadth behind the edge, so a thin wall is climbed too and then crossed by walking on.
 */
export function findLedge(w: Walker, x: number, z: number, reach: number): Ledge | null {
  const { probe, position: p } = w, body = w.shape, up = w.up;
  const wall = probe.cast(body, p.x, p.y + up, p.z, x * REACH, 0, z * REACH, 0.01);
  if (!wall || wall.nx * x + wall.nz * z > -0.35) return null;
  const forward = wall.t * REACH + w.radius + HAND, tx = p.x + x * forward, tz = p.z + z * forward;
  const from = p.y + reach + w.foot.radius + 0.02;
  if (!probe.isFree(w.foot, tx, from, tz)) return null;
  const top = probe.cast(w.foot, tx, from, tz, 0, -reach, 0, 0);
  if (!top || top.ny < WALKABLE) return null;
  const y = from - reach * top.t - w.foot.radius, height = y - p.y;
  if (height < 0.3) return null;
  // Room for the body on the way up and at the end.
  const roof = probe.cast(body, p.x, p.y + up, p.z, 0, height + 0.03, 0, 0);
  if (roof && roof.ny < -0.3) return null;
  if (!probe.isFree(body, tx, y + up + 0.03, tz)) return null;
  return { to: { x: tx, y: y + 0.01, z: tz }, height, x, z };
}

/** Hands on the edge, body up, then forward onto it. */
export class Climb {
  readonly seconds: number;
  readonly ledge: Ledge;
  readonly #walker: Walker;
  readonly #from: Point3;
  #time = 0;

  constructor(walker: Walker, ledge: Ledge) {
    this.#walker = walker;
    this.ledge = ledge;
    this.#from = { ...walker.position };
    this.seconds = 0.24 + 0.26 * ledge.height;
    walker.leaveCarrier(false);
    walker.velocity.x = walker.velocity.y = walker.velocity.z = 0;
    walker.grounded = false;
  }

  /** 0..1 */
  get progress(): number {
    return Math.min(1, this.#time / this.seconds);
  }

  /** True at the end; the body then stands on the edge and goes on forward. */
  step(dt: number): boolean {
    this.#time += dt;
    const t = this.progress, up = smoothstep(0, 0.78, t), on = smoothstep(0.55, 1, t), a = this.#from, b = this.ledge.to, p = this.#walker.position;
    p.x = a.x + (b.x - a.x) * on;
    p.y = a.y + (b.y - a.y) * up;
    p.z = a.z + (b.z - a.z) * on;
    if (t < 1) return false;
    this.#walker.settle(0.2);
    this.#walker.velocity.x = this.ledge.x * 1.6;
    this.#walker.velocity.z = this.ledge.z * 1.6;
    return true;
  }
}
