/** The body of the person who strokes: leans after the reach, looks at the animal, lays the palm on the fur and the fingers around it. */
import { clamp, damp, lerp, smoothstep } from '@core';
import { aimTorso, B, Footing, Gaze, GRIP, reachHand, readPose, solveSkeleton, type Ground, type Pose, type Rig } from '@kit/person/motion/index.ts';
import { qFromYZ, qLocal, qMul, qSlerp } from '@kit/person/motion/quat.ts';
import type { PoseFrame } from '@contracts/ext/characters.ts';

/** One hand, in the world. */
export interface Reach {
  /** 0 = the arm of the clip, 1 = on the place. */
  weight: number;
  x: number; y: number; z: number;
  /** Away from the fur. */
  nx: number; ny: number; nz: number;
  /** Where the fingers would like to point. */
  fx: number; fy: number; fz: number;
  tips: number;
  /** Metres between palm and fur. */
  gap: number;
  /** Held in the air, for a paw or a nose: nothing to lie on. */
  loose: boolean;
}

export const reach = (): Reach => ({ weight: 0, x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, fx: 0, fy: 0, fz: -1, tips: 0, gap: 0, loose: false });

/** Metres from a place in the world to the fur, negative inside. */
export type Fur = (x: number, y: number, z: number) => number;

const DEG = Math.PI / 180;
/** Inner side of the bent fingers, from the knuckles: along the hand, towards the palm. Measured on the mesh. */
const FINGERS = [[0.03, 0.045], [0.058, 0.066], [0.02, 0.062]] as const;
/** Bend of the fingers that scratch. */
const SCRATCH = -14 * DEG;
/** Points of the palm that must not sink in: along the fingers, towards the thumb. */
const PALM = [[0.06, 0], [0.105, 0.024], [0.105, -0.027], [0.082, 0]] as const;
/** Metres the heel of the hand and the edge of the palm press into the fur where the body is hollow. */
const PRESS = 0.006;
/** The hand of a scratching finger stands this steep. */
const STEEP = 32 * DEG;

const P = new Float64Array(26 * 3), W = new Float64Array(26 * 4), thumb = new Float64Array(3), palm = new Float64Array(3), v = new Float64Array(3);
const trial = new Float32Array(107), Q = new Float64Array(12);

function turned(q: Float64Array, i: number, x: number, y: number, z: number): void {
  const qx = q[i]!, qy = q[i + 1]!, qz = q[i + 2]!, qw = q[i + 3]!, tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
  v[0] = x + qw * tx + qy * tz - qz * ty;
  v[1] = y + qw * ty + qz * tx - qx * tz;
  v[2] = z + qw * tz + qx * ty - qy * tx;
}

export class Stroker {
  readonly right = reach();
  readonly left = reach();
  /** What the eyes rest on, world. */
  readonly look = { x: 0, y: 0, z: 0, on: false };
  /** Feet of the figure in the world; the caller writes it where it writes the character. */
  readonly stand = { x: 0, y: 0, z: 0, yaw: 0 };
  /** 1 = the body kneels and may lean; 0 = the clip alone. */
  weight = 0;
  fur: Fur | null = null;
  /** Largest distance between a wanted and a real palm in the last frame, metres. */
  miss = 0;
  /** Metres the palm had to come out of the body again. */
  pushed = 0;
  readonly #gaze = new Gaze();
  readonly #footing = new Footing();
  readonly #aim = { x: 0, y: 0, z: 0 };
  readonly #curl = [0, 0];
  #lean = 0;
  #scale = 1;
  #lift = 0;
  #cos = 1;
  #sin = 0;
  #ground: PoseFrame['ground'] = null;

  /** Last layer on the pose; `rig` = the `Rig` of the body. */
  readonly layer = (pose: Pose, rig: unknown, f: PoseFrame): void => this.apply(pose, rig as Rig, f);

  apply(pose: Pose, rig: Rig, f: PoseFrame): void {
    this.#scale = f.scale;
    this.#lift = f.lift;
    this.#cos = Math.cos(this.stand.yaw);
    this.#sin = Math.sin(this.stand.yaw);
    this.#ground = f.ground;
    if (f.ground) this.#footing.update(pose, rig, f.dt, this.#probe, this.weight);
    this.#bend(pose, rig, f.dt);
    if (this.look.on) this.#model(this.look.x, this.look.y, this.look.z, this.#aim);
    this.#gaze.target = this.look.on ? this.#aim : null;
    this.#gaze.update(pose, rig, f.dt);
    this.miss = this.pushed = 0;
    if (this.right.weight > 0) this.#hand(pose, rig, 'r', this.right, f.dt);
    if (this.left.weight > 0) this.#hand(pose, rig, 'l', this.left, f.dt);
  }

  #model(x: number, y: number, z: number, out: { x: number; y: number; z: number }): void {
    const s = this.stand, dx = x - s.x, dz = z - s.z, k = 1 / this.#scale;
    out.x = (dx * this.#cos - dz * this.#sin) * k;
    out.y = (y - s.y - this.#lift) * k;
    out.z = (dx * this.#sin + dz * this.#cos) * k;
  }

  /** The trunk bends and turns as far as the shorter arm asks for, not more. */
  #bend(pose: Pose, rig: Rig, dt: number): void {
    const { right, left } = this, two = left.weight, at = AIM;
    let wanted = 0;
    if (right.weight > 0) {
      this.#model(right.x + right.nx * right.gap, right.y + right.ny * right.gap, right.z + right.nz * right.gap, at);
      const arm = (Math.hypot(...triple(rig, B['forearm.r'])) + Math.hypot(...triple(rig, B['hand.r']))) * 0.9 + 0.045 * rig.scale;
      const short = (k: number): boolean => {
        trial.set(pose);
        this.#turn(trial, rig, k, two);
        solveSkeleton(trial, rig, P, W, 26);
        const h = B['upperarm.r'] * 3;
        return Math.hypot(at.x - P[h]!, at.y - P[h + 1]!, at.z - P[h + 2]!) > arm;
      };
      if (short(0)) {
        let low = 0, high = 1;
        for (let i = 0; i < 6; i++) {
          const mid = (low + high) / 2;
          if (short(mid)) low = mid;
          else high = mid;
        }
        wanted = high;
      }
      wanted *= smoothstep(0, 1, right.weight);
    }
    this.#lean = damp(this.#lean, wanted, 14, dt);
    if (this.#lean > 0.003) this.#turn(pose, rig, this.#lean, two);
  }

  #turn(pose: Pose, rig: Rig, k: number, two: number): void {
    const side = Math.atan2(-AIM.x, -AIM.z);
    // The shoulder of the reaching arm comes forward; with both hands out the chest stays square.
    aimTorso(pose, rig, k * (clamp(side * 0.7, -0.5, 0.6) + 0.32 * (1 - two)), -k * 48 * DEG);
  }

  #hand(pose: Pose, rig: Rig, side: 'l' | 'r', r: Reach, dt: number): void {
    const s = side === 'l' ? -1 : 1, at = SPOT, i = s > 0 ? 0 : 1, k = rig.scale, unit = this.#scale;
    // Fingers along the fur, then tipped towards it for a scratch.
    const d = r.fx * r.nx + r.fy * r.ny + r.fz * r.nz;
    let fx = r.fx - r.nx * d, fy = r.fy - r.ny * d, fz = r.fz - r.nz * d;
    const l = 1 / (Math.hypot(fx, fy, fz) || 1), steep = r.tips * STEEP, c = Math.cos(steep), n = Math.sin(steep);
    fx *= l; fy *= l; fz *= l;
    const ux = fx * c - r.nx * n, uy = fy * c - r.ny * n, uz = fz * c - r.nz * n, qx = -r.nx * c - fx * n, qy = -r.ny * c - fy * n, qz = -r.nz * c - fz * n;
    // The contact slides from the middle of the palm to the tips.
    const knuckle = Math.hypot(...triple(rig, B['fingers.r'])), tip = FINGERS[1], along = ((knuckle - (GRIP.along - tip[0] * Math.cos(SCRATCH) + tip[1] * Math.sin(SCRATCH)) * k) * r.tips) * unit, deep = (tip[0] * Math.sin(SCRATCH) + tip[1] * Math.cos(SCRATCH) - GRIP.palm) * r.tips * k * unit;
    let out = r.gap;
    const gx = r.x - ux * along - qx * deep, gy = r.y - uy * along - qy * deep, gz = r.z - uz * along - qz * deep;
    // Direction in the model: thumb = fingers x palm on the right hand, the other way round on the left one.
    const dir = (x: number, z: number): [number, number] => [x * this.#cos - z * this.#sin, x * this.#sin + z * this.#cos];
    const [mux, muz] = dir(ux, uz), [mqx, mqz] = dir(qx, qz);
    thumb[0] = s * (uy * mqz - muz * qy);
    thumb[1] = s * (muz * mqx - mux * mqz);
    thumb[2] = s * (mux * qy - uy * mqx);
    palm[0] = mqx;
    palm[1] = qy;
    palm[2] = mqz;
    this.#elbow(pose, rig, s, r);
    BEFORE.set(pose);
    for (let round = 0; round < 3; round++) {
      if (round) pose.set(BEFORE);
      readPose(pose, rig);
      this.#model(gx + r.nx * out, gy + r.ny * out, gz + r.nz * out, at);
      const miss = reachHand(pose, rig, side, at.x, at.y, at.z, smoothstep(0, 1, r.weight), thumb, palm);
      if (r.weight >= 1) this.miss = Math.max(this.miss, miss * unit);
      solveSkeleton(pose, rig, P, W);
      if (!this.fur || r.loose || r.gap > 0.09 || r.weight < 1) break;
      // The wrist cannot follow everywhere and the body is not flat: the hand moves until what should touch does touch.
      const flat = this.#palm(side, rig), tips = r.tips > 0.05 ? this.#fingers(side, rig, SCRATCH) : flat, share = smoothstep(0.1, 0.45, r.tips), middle = this.#depth(side, side === 'l' ? B['hand.l'] : B['hand.r'], GRIP.along * rig.scale, GRIP.palm * rig.scale, 0), rest = Math.min(flat + PRESS, middle), off = Math.min(rest, lerp(rest, tips, share)) - r.gap;
      if (Math.abs(off) < 0.0012) break;
      out -= clamp(off, -0.05, 0.07);
      this.pushed = Math.max(this.pushed, Math.abs(out - r.gap));
    }
    const free = this.fur && !r.loose && r.gap < 0.12 ? lerp(this.#close(side, rig), Math.min(this.#close(side, rig), SCRATCH), smoothstep(0.1, 0.45, r.tips)) : 0;
    // They open at once and close softly.
    this.#curl[i] = free < this.#curl[i]! && r.gap < 0.03 ? free : damp(this.#curl[i]!, free, 12, dt);
    const finger = (side === 'l' ? B['fingers.l'] : B['fingers.r']) * 4, w = smoothstep(0, 1, r.weight), a = -s * this.#curl[i]! / 2;
    pose[finger] = lerp(pose[finger]!, 0, w);
    pose[finger + 1] = lerp(pose[finger + 1]!, 0, w);
    pose[finger + 2] = lerp(pose[finger + 2]!, Math.sin(a), w);
    pose[finger + 3] = Math.cos(Math.asin(clamp(pose[finger + 2]!, -1, 1)));
  }

  /** The elbow hangs beside the body and does not fly up: the upper arm is turned about itself before the reach is solved. */
  #elbow(pose: Pose, rig: Rig, s: 1 | -1, r: Reach): void {
    const upper = s > 0 ? B['upperarm.r'] : B['upperarm.l'], parent = upper - 1, at = SPOT;
    solveSkeleton(pose, rig, P, W);
    this.#model(r.x, r.y, r.z, at);
    qMul(Q, 0, W, parent * 4, pose, upper * 4);
    qFromYZ(Q, 4, P[upper * 3]! - at.x, P[upper * 3 + 1]! - at.y, P[upper * 3 + 2]! - at.z, 0.5 * s, -0.75, 0.4);
    qSlerp(Q, 8, Q, 0, Q, 4, smoothstep(0, 1, r.weight));
    qLocal(pose, upper * 4, W, parent * 4, Q, 8);
  }

  /** Distance from the fur of a point of the hand: along the fingers, towards the palm, towards the thumb. */
  #depth(side: 'l' | 'r', bone: number, along: number, deep: number, t: number): number {
    const s = side === 'l' ? 1 : -1;
    turned(W, bone * 4, s * deep, -along, -t);
    const x = (P[bone * 3]! + v[0]!) * this.#scale, y = (P[bone * 3 + 1]! + v[1]!) * this.#scale + this.#lift, z = (P[bone * 3 + 2]! + v[2]!) * this.#scale, at = this.stand;
    return this.fur!(at.x + x * this.#cos + z * this.#sin, at.y + y, at.z + z * this.#cos - x * this.#sin);
  }

  /** Fur under the palm and under the fingers when they are bent by `curl`, metres. */
  #palm(side: 'l' | 'r', rig: Rig): number {
    let least = Infinity;
    for (const [a, t] of PALM) least = Math.min(least, this.#depth(side, side === 'l' ? B['hand.l'] : B['hand.r'], a * rig.scale, GRIP.palm * rig.scale, t * rig.scale));
    return least;
  }

  #fingers(side: 'l' | 'r', rig: Rig, curl: number): number {
    const root = triple(rig, side === 'l' ? B['fingers.l'] : B['fingers.r']), k = rig.scale, c = Math.cos(curl), n = Math.sin(curl);
    let least = Infinity;
    for (const [along, deep] of FINGERS) least = Math.min(least, this.#depth(side, side === 'l' ? B['hand.l'] : B['hand.r'], -root[1] + (along * c - deep * n) * k, Math.abs(root[0]) + (along * n + deep * c) * k, -root[2]));
    return least;
  }

  /** The most the fingers can close before they touch: they lie around the body, never in it. */
  #close(side: 'l' | 'r', rig: Rig): number {
    for (let a = 36; a > -64; a -= 6) if (this.#fingers(side, rig, a * DEG) > 0.002) return a * DEG;
    return -64 * DEG;
  }

  readonly #probe = (x: number, z: number, out: Ground): boolean => {
    const under = this.#ground!, y = under(x, z), e = 0.12;
    if (!Number.isFinite(y)) return false;
    const nx = (y - under(x + e, z)) / e, nz = (y - under(x, z + e)) / e, slope = Math.abs(nx) < 0.7 && Math.abs(nz) < 0.7, l = slope ? Math.hypot(nx, 1, nz) : 1;
    out.y = y;
    out.nx = slope ? nx / l : 0;
    out.ny = 1 / l;
    out.nz = slope ? nz / l : 0;
    return true;
  };
}

const AIM = { x: 0, y: 0, z: 0 }, SPOT = { x: 0, y: 0, z: 0 }, BEFORE = new Float32Array(107);
const triple = (rig: Rig, bone: number): [number, number, number] => [rig.rest[bone * 3]!, rig.rest[bone * 3 + 1]!, rig.rest[bone * 3 + 2]!];
