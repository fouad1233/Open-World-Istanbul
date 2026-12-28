import type RAPIER from '@dimforge/rapier3d-compat';
import type { PhysicsService, Point3 } from '@contracts';
import { approach } from '@core';
import { Probe, type CastHit } from './probe.ts';

export const BODY = { radius: 0.28, height: 1.78, crouched: 1.12 };
/** Metres the feet get over without a jump: kerbs, steps, a low bench. */
export const STEP_UP = 0.42;
/** Metres the feet follow the ground down instead of taking off. */
const STEP_DOWN = 0.36;
/** In the air the feet are pulled onto an edge this much above them. */
const EDGE_HELP = 0.24;
const FOOT_RADIUS = 0.21;
const SKIN = 0.015;
/** Pushed off by this much after every touch: closer than `SKIN` a cast reports a hit at once, even for a way along the wall. */
const OFF = 0.001;
/** Stronger than real gravity: jumps feel light but do not float. */
export const GRAVITY = 14;
const JUMP_SPEED = 4.5;
const TERMINAL = 54;
const WALKABLE = Math.cos((48 * Math.PI) / 180);
const ACCELERATE = 42, BRAKE = 34, TURN = 60, AIR = 9;
const COYOTE = 0.1;

export interface Wish {
  /** Unit direction in the world times 0..1. */
  x: number;
  z: number;
  /** Metres per second at 1. */
  speed: number;
}

/**
 * The body of the player on its feet. A capsule that hangs a step height above the ground does the bumping, a ball that is
 * lowered from it finds the ground: kerbs and stairs need no special case. Velocity is relative to what the player stands on.
 */
/** m/s: faster than any deck. */
const PUT = 120;

export class Walker {
  /** Feet, after the last fixed step. */
  readonly position: Point3 = { x: 0, y: 0, z: 0 };
  readonly velocity: Point3 = { x: 0, y: 0, z: 0 };
  grounded = false;
  /** On a slope that is too steep to stand on. */
  sliding = false;
  crouched = false;
  /** Thrown off the feet: no control, vehicles pass through. */
  loose = false;
  /** Seconds since the ground was left. */
  airTime = 0;
  /** Set for one step: speed at touch-down. */
  landed = 0;
  /** Ground normal. */
  readonly normal: Point3 = { x: 0, y: 1, z: 0 };
  groundCollider: RAPIER.Collider | null = null;
  /** The moving thing underneath, its velocity at the feet and its turn during the last step. */
  carrier: RAPIER.RigidBody | null = null;
  readonly carried: Point3 = { x: 0, y: 0, z: 0 };
  carriedYaw = 0;
  /** Feet in the frame of the carrier. */
  readonly local: Point3 = { x: 0, y: 0, z: 0 };
  readonly probe: Probe;

  readonly #tall: RAPIER.Shape;
  readonly #short: RAPIER.Shape;
  /** The ball that finds the ground. */
  readonly foot: RAPIER.Ball;
  /** Everything a swimmer could get hold of. */
  readonly arms: RAPIER.Cuboid;
  readonly radius = BODY.radius;
  readonly #upTall: number;
  readonly #upShort: number;
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  readonly #ground = { y: 0, nx: 0, ny: 1, nz: 0, collider: null as RAPIER.Collider | null };
  #carrierTurn = { x: 0, y: 0, z: 0, w: 1 };
  #jumped = false;

  constructor(physics: PhysicsService, body: RAPIER.RigidBody) {
    this.probe = new Probe(physics, body);
    const { Capsule, Ball, Cuboid } = physics.rapier, half = (h: number): number => (h - STEP_UP) / 2;
    this.#tall = new Capsule(half(BODY.height) - BODY.radius, BODY.radius);
    this.#short = new Capsule(Math.max(0.01, half(BODY.crouched) - BODY.radius), BODY.radius);
    this.foot = new Ball(FOOT_RADIUS);
    this.arms = new Cuboid(1, 2, 1);
    this.#upTall = STEP_UP + half(BODY.height);
    this.#upShort = STEP_UP + half(BODY.crouched);
  }

  /** What bumps: from step height up to the head. */
  get shape(): RAPIER.Shape {
    return this.crouched ? this.#short : this.#tall;
  }

  /** Height of the middle of the capsule above the feet. */
  get up(): number {
    return this.crouched ? this.#upShort : this.#upTall;
  }

  get speed(): number {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  place(x: number, y: number, z: number): void {
    Object.assign(this.position, { x, y, z });
    Object.assign(this.velocity, { x: 0, y: 0, z: 0 });
    this.leaveCarrier(false);
    this.airTime = this.landed = 0;
    this.sliding = this.loose = this.#jumped = false;
    this.#touchGround(STEP_DOWN);
    // On a deck: without this the body would be taken to the middle of the ship with the next step.
    this.remember();
  }

  /** False when there is no room to stand up. */
  crouch(on: boolean): boolean {
    if (on === this.crouched) return true;
    if (!on && !this.probe.isFree(this.#tall, this.position.x, this.position.y + this.#upTall + 0.01, this.position.z)) return false;
    this.crouched = on;
    return true;
  }

  canJump(): boolean {
    return !this.loose && !this.#jumped && (this.grounded || this.airTime < COYOTE);
  }

  jump(speed = JUMP_SPEED): void {
    this.#takeOff();
    this.velocity.y = Math.max(0, this.velocity.y) + speed;
    this.#jumped = true;
  }

  /** Letting the button go early makes a small hop, still high enough for a kerb. */
  cutJump(): void {
    if (this.#jumped && this.velocity.y > 3.2) this.velocity.y = 3.2;
  }

  /** Adds a push and takes the ground away: explosions, cars. */
  launch(v: Readonly<Point3>): void {
    this.#takeOff();
    this.velocity.x += v.x;
    this.velocity.y = Math.max(this.velocity.y, v.y);
    this.velocity.z += v.z;
    this.loose = true;
  }

  /** Before the physics step. */
  step(dt: number, wish: Wish): void {
    this.landed = 0;
    this.#escape();
    const walks = wish.x !== 0 || wish.z !== 0;
    if (this.sliding) this.#slip(dt, wish);
    else if (this.grounded) this.loose ? this.#scrape(dt) : this.#drive(dt, wish, wish.speed, walks ? ACCELERATE : BRAKE);
    else {
      // Air steers a little but never brakes a run-up.
      if (!this.loose) this.#drive(dt, wish, Math.max(wish.speed, this.speed), walks ? AIR : 1.2);
      this.velocity.y = Math.max(-TERMINAL, this.velocity.y - GRAVITY * dt);
      this.airTime += dt;
    }

    const { position: p, velocity: v } = this, x = p.x, z = p.z, wasGrounded = this.grounded;
    this.#slide(v.x * dt, v.z * dt);
    if (wasGrounded && !this.sliding && this.#uphillWall()) {
      // Too steep ahead: treat the slope as a wall and try once more along it.
      p.x = x;
      p.z = z;
      const { nx, nz } = this.#ground, l = Math.hypot(nx, nz) || 1, into = (v.x * nx + v.z * nz) / l;
      if (into < 0) {
        v.x -= (into * nx) / l;
        v.z -= (into * nz) / l;
      }
      this.#slide(v.x * dt, v.z * dt);
      if (this.#uphillWall()) {
        p.x = x;
        p.z = z;
        v.x = v.z = 0;
      }
    }
    if (wasGrounded) {
      if (!this.#touchGround(STEP_DOWN)) this.#takeOff();
    } else this.#fall(v.y * dt);
    this.remember();
  }

  /** After the physics step: go where the ferry, the train or the lift went. */
  follow(dt: number): void {
    const { carrier: b, position: p } = this;
    Object.assign(this.carried, { x: 0, y: 0, z: 0 });
    this.carriedYaw = 0;
    if (!b) return;
    if (!b.isValid()) return this.leaveCarrier(false);
    const [x, y, z] = [p.x, p.y, p.z], old = this.#carrierTurn, q = b.rotation(), t = b.translation();
    rotate(this.local, q, p);
    p.x += t.x;
    p.y += t.y;
    p.z += t.z;
    this.carried.x = (p.x - x) / dt;
    this.carried.y = (p.y - y) / dt;
    this.carried.z = (p.z - z) / dt;
    // Nothing drives so fast: the deck was put somewhere else, and nobody is thrown off by that.
    if (Math.hypot(this.carried.x, this.carried.y, this.carried.z) > PUT) Object.assign(this.carried, { x: 0, y: 0, z: 0 });
    this.carriedYaw = yawOf(q) - yawOf(old);
    if (this.carriedYaw > Math.PI) this.carriedYaw -= 2 * Math.PI;
    else if (this.carriedYaw < -Math.PI) this.carriedYaw += 2 * Math.PI;
    // The velocity is seen from the deck; it turns with it.
    if (this.carriedYaw) {
      const c = Math.cos(this.carriedYaw), s = Math.sin(this.carriedYaw), v = this.velocity;
      [v.x, v.z] = [v.x * c + v.z * s, v.z * c - v.x * s];
    }
    this.#carrierTurn = { x: q.x, y: q.y, z: q.z, w: q.w };
  }

  /** `keep`: the speed of the train stays in the body when it jumps off. */
  leaveCarrier(keep: boolean): void {
    if (this.carrier && keep) {
      this.velocity.x += this.carried.x;
      this.velocity.y += this.carried.y;
      this.velocity.z += this.carried.z;
    }
    this.carrier = null;
    Object.assign(this.carried, { x: 0, y: 0, z: 0 });
    this.carriedYaw = 0;
  }

  /** Moves freely in three dimensions with bumping: swimming, gliding, being pushed. Returns the last thing touched. */
  drift(dx: number, dy: number, dz: number): CastHit | null {
    const p = this.position;
    let touched: CastHit | null = null;
    for (let i = 0; i < 4 && Math.hypot(dx, dy, dz) > 1e-6; i++) {
      const hit = this.probe.cast(this.shape, p.x, p.y + this.up, p.z, dx, dy, dz, SKIN);
      const t = hit ? hit.t : 1;
      p.x += dx * t;
      p.y += dy * t;
      p.z += dz * t;
      if (!hit) break;
      touched = hit;
      p.x += hit.nx * OFF;
      p.y += hit.ny * OFF;
      p.z += hit.nz * OFF;
      const into = (dx * hit.nx + dy * hit.ny + dz * hit.nz) * (1 - t), k = 1 - t;
      [dx, dy, dz] = [dx * k - into * hit.nx, dy * k - into * hit.ny, dz * k - into * hit.nz];
      const v = this.velocity, push = v.x * hit.nx + v.y * hit.ny + v.z * hit.nz;
      if (push < 0) {
        v.x -= push * hit.nx;
        v.y -= push * hit.ny;
        v.z -= push * hit.nz;
      }
    }
    return touched;
  }

  /** Is there ground at most `below` metres under the feet? Stands on it if so. */
  settle(below: number): boolean {
    return this.#touchGround(below);
  }

  /* ---------------------------------------------------------------- parts of a step */

  /** Velocity towards the wish. Changing direction is quicker than starting: no ice. */
  #drive(dt: number, wish: Wish, speed: number, rate: number): void {
    const v = this.velocity, tx = wish.x * speed, tz = wish.z * speed, dx = tx - v.x, dz = tz - v.z;
    const d = Math.hypot(dx, dz);
    if (d < 1e-5) return;
    if (this.grounded && v.x * tx + v.z * tz < 0) rate = TURN;
    const k = Math.min(1, (rate * dt) / d);
    v.x += dx * k;
    v.z += dz * k;
  }

  /** A body that slides on its back. */
  #scrape(dt: number): void {
    const v = this.velocity, s = this.speed;
    if (!s) return;
    const k = approach(s, 0, 9 * dt) / s;
    v.x *= k;
    v.z *= k;
  }

  #slip(dt: number, wish: Wish): void {
    const { velocity: v, normal: n } = this, pull = GRAVITY * n.y;
    v.x += (pull * n.x + wish.x * 3) * dt;
    v.z += (pull * n.z + wish.z * 3) * dt;
    const k = Math.exp(-0.9 * dt);
    v.x *= k;
    v.z *= k;
  }

  /** Horizontal move with sliding along whatever is in the way. */
  #slide(dx: number, dz: number): void {
    const p = this.position, v = this.velocity;
    let px = 0, pz = 0;
    for (let i = 0; i < 4 && Math.hypot(dx, dz) > 1e-6; i++) {
      const hit = this.probe.cast(this.shape, p.x, p.y + this.up, p.z, dx, 0, dz, SKIN);
      if (!hit) {
        p.x += dx;
        p.z += dz;
        return;
      }
      p.x += dx * hit.t;
      p.z += dz * hit.t;
      this.#shove(hit);
      let nx = hit.nx, nz = hit.nz;
      const l = Math.hypot(nx, nz);
      // Straight above or below: brushes along a ceiling.
      if (l < 0.05) {
        p.y -= Math.sign(hit.ny) * -0.002;
        continue;
      }
      nx /= l;
      nz /= l;
      p.x += nx * OFF;
      p.z += nz * OFF;
      const k = 1 - hit.t, into = Math.min(0, dx * nx + dz * nz) * k;
      dx = dx * k - into * nx;
      dz = dz * k - into * nz;
      // Two walls that both push back: the corner is the end.
      if (i && dx * px + dz * pz < 0) dx = dz = 0;
      [px, pz] = [nx, nz];
      const push = v.x * nx + v.z * nz;
      if (push < 0) {
        v.x -= push * nx;
        v.z -= push * nz;
      }
    }
  }

  /** Loose things get out of the way of a walking person. */
  #shove(hit: CastHit): void {
    const b = hit.collider.parent();
    if (!b?.isDynamic() || b.mass() > 400) return;
    const push = -(this.velocity.x * hit.nx + this.velocity.z * hit.nz);
    if (push <= 0) return;
    const j = Math.min(b.mass(), 60) * push * 0.35;
    b.applyImpulseAtPoint({ x: -hit.nx * j, y: 0, z: -hit.nz * j }, { x: hit.x, y: hit.y, z: hit.z }, true);
  }

  /** Something moved into the body: out of it again, at most a hand's breadth per step. */
  #escape(): void {
    const at = this.#at, p = this.position;
    for (let i = 0; i < 3; i++) {
      Object.assign(at, { x: p.x, y: p.y + this.up, z: p.z });
      let moved = false;
      this.probe.resolve(this.shape, at, (nx, ny, nz, depth) => {
        const d = Math.min(depth + 0.002, 0.25), side = Math.hypot(nx, nz);
        // Mostly sideways: a kerb must not lift, a low ceiling must not press into the ground.
        const k = side > 0.3 ? 1 / side : 0;
        const [x, y, z] = k ? [nx * k * d, 0, nz * k * d] : [nx * d, ny * d, nz * d];
        p.x += x;
        p.y += y;
        p.z += z;
        at.x += x;
        at.y += y;
        at.z += z;
        moved = true;
      });
      if (!moved) return;
    }
  }

  /** True when the ground at the new place rises and is too steep to walk on. */
  #uphillWall(): boolean {
    return this.#findGround(STEP_UP - 0.02) && this.#ground.ny < WALKABLE && this.#ground.y > this.position.y + 0.004;
  }

  /** Lowers the ball from step height. Fills `#ground` with the height of the feet and the true slope of the surface. */
  #findGround(below: number): boolean {
    const p = this.position, g = this.#ground, top = p.y + STEP_UP + FOOT_RADIUS, way = STEP_UP + below;
    const hit = this.probe.cast(this.foot, p.x, top, p.z, 0, -way, 0, 0);
    if (!hit) return false;
    g.collider = hit.collider;
    [g.nx, g.ny, g.nz] = [hit.nx, hit.ny, hit.nz];
    g.y = top - way * hit.t - FOOT_RADIUS;
    // On an edge the ball touches with a slanted normal; what counts is the surface behind the edge.
    const l = Math.hypot(hit.x - p.x, hit.z - p.z), k = l > 1e-3 ? 0.015 / l : 0, fx = hit.x + (hit.x - p.x) * k, fz = hit.z + (hit.z - p.z) * k;
    const face = this.probe.rayDown(fx, hit.y + FOOT_RADIUS * 0.9, fz, FOOT_RADIUS + 0.2);
    if (!face) return true;
    if (face.nx * g.nx + face.ny * g.ny + face.nz * g.nz > 0.996) {
      // Flat: the height is where this surface passes under the feet. The ball alone would hover on slopes, and casting a shape
      // onto something hundreds of metres long is up to 15 cm wrong and different every time. Rays are exact.
      g.y = face.y + (face.nx * (fx - p.x) + face.nz * (fz - p.z)) / Math.max(0.3, face.ny);
      [g.nx, g.ny, g.nz] = [face.nx, face.ny, face.nz];
    } else if (face.ny > g.ny) [g.nx, g.ny, g.nz] = [face.nx, face.ny, face.nz];
    return true;
  }

  #touchGround(below: number): boolean {
    if (!this.#findGround(below)) return false;
    const g = this.#ground, p = this.position, rise = g.y - p.y;
    // Under a stair or a low arch there may be no room to go up.
    if (rise > 0.01) {
      const roof = this.probe.cast(this.shape, p.x, p.y + this.up, p.z, 0, rise, 0, 0);
      if (roof && roof.ny < -0.3) return this.grounded;
    }
    p.y = g.y;
    this.#stand();
    return true;
  }

  #stand(): void {
    const g = this.#ground;
    this.grounded = true;
    this.#jumped = false;
    this.airTime = 0;
    this.sliding = g.ny < WALKABLE;
    Object.assign(this.normal, { x: g.nx, y: g.ny, z: g.nz });
    this.velocity.y = 0;
    this.groundCollider = g.collider;
    const body = g.collider?.parent() ?? null, moving = body && !body.isFixed() ? body : null;
    if (moving?.handle === this.carrier?.handle) return;
    if (this.carrier) this.leaveCarrier(true);
    if (!moving) return;
    // From now on speeds count relative to the new deck.
    this.carrier = moving;
    const v = moving.velocityAtPoint(this.position);
    if (Math.hypot(v.x, v.z) > PUT) return;
    this.velocity.x -= v.x;
    this.velocity.z -= v.z;
  }

  #takeOff(): void {
    if (this.grounded) this.leaveCarrier(true);
    this.grounded = this.sliding = false;
    this.groundCollider = null;
    Object.assign(this.normal, { x: 0, y: 1, z: 0 });
  }

  /** Straight up or down. A wall beside the body is no floor and no ceiling: keeps clear of it and goes on. Returns the floor or ceiling. */
  #upDown(dy: number): CastHit | null {
    const p = this.position;
    for (let i = 0; i < 4 && Math.abs(dy) > 1e-6; i++) {
      const hit = this.probe.cast(this.shape, p.x, p.y + this.up, p.z, 0, dy, 0, 0);
      p.y += dy * (hit ? hit.t : 1);
      if (!hit || Math.abs(hit.ny) > 0.2) return hit;
      const l = Math.hypot(hit.nx, hit.nz);
      p.x += (hit.nx / l) * OFF;
      p.z += (hit.nz / l) * OFF;
      dy *= 1 - hit.t;
    }
    return null;
  }

  #fall(dy: number): void {
    const p = this.position, v = this.velocity;
    if (dy > 0) {
      const roof = this.#upDown(dy);
      if (roof && roof.ny < -0.3) v.y = 0;
      return;
    }
    if (!this.#findGround(Math.max(-dy, 0.001) + 0.01) || this.#ground.y > p.y + EDGE_HELP) {
      // The ground is out of reach, but the hips may land on something wide.
      const y = p.y, block = this.#upDown(dy);
      // Whoever hangs somewhere does not gather speed meanwhile.
      v.y *= Math.min(1, (p.y - y) / Math.min(dy, -1e-6));
      if (block && block.ny > 0.2) {
        v.x += block.nx * 0.6;
        v.z += block.nz * 0.6;
        v.y = Math.max(v.y, -3);
      }
      return;
    }
    const speed = -v.y;
    p.y = this.#ground.y;
    const steep = this.#ground.ny < WALKABLE;
    this.#stand();
    if (steep) return;
    this.landed = Math.max(0.01, speed);
  }

  /** Keeps the place on the deck, to find it again after the deck has moved. Part of `step`; call it when the body rests. */
  remember(): void {
    const b = this.carrier;
    if (!b) return;
    const q = b.rotation(), t = b.translation(), p = this.position;
    rotate({ x: p.x - t.x, y: p.y - t.y, z: p.z - t.z }, { x: -q.x, y: -q.y, z: -q.z, w: q.w }, this.local);
    this.#carrierTurn = { x: q.x, y: q.y, z: q.z, w: q.w };
  }
}

export interface Turn { x: number; y: number; z: number; w: number }

export function rotate(v: Readonly<Point3>, q: Readonly<Turn>, out: Point3): Point3 {
  const { x, y, z } = v, ix = q.w * x + q.y * z - q.z * y, iy = q.w * y + q.z * x - q.x * z, iz = q.w * z + q.x * y - q.y * x, iw = -q.x * x - q.y * y - q.z * z;
  out.x = ix * q.w - iw * q.x - iy * q.z + iz * q.y;
  out.y = iy * q.w - iw * q.y - iz * q.x + ix * q.z;
  out.z = iz * q.w - iw * q.z - ix * q.y + iy * q.x;
  return out;
}

export const yawOf = (q: Readonly<Turn>): number => Math.atan2(2 * (q.w * q.y + q.x * q.z), 1 - 2 * (q.y * q.y + q.x * q.x));
