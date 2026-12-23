/** Live movement on top of a finished pose: breath, leaning, looking, aiming, being hit. No allocations per frame. */
import { ROOT, type Pose } from './pose.ts';
import { DEG, qAxis, qLocal, qMul, qRotate, type Floats } from './quat.ts';
import { B, solveSkeleton, type Rig } from './rig.ts';

const P = new Float64Array(26 * 3), W = new Float64Array(26 * 4), q = new Float64Array(4 * 4), v = new Float64Array(3 * 2);
const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);

/** pose[bone] = pose[bone] * rotation about a local axis. */
function turnLocal(pose: Pose, bone: number, x: number, y: number, z: number, angle: number): void {
  qAxis(q, 0, x, y, z, angle);
  qMul(q, 4, pose, bone * 4, q, 0);
  for (let i = 0; i < 4; i++) pose[bone * 4 + i] = q[4 + i]!;
}

/** Turns a bone and everything on it about an axis of the model: needs W of its parent, keeps W of the bone right. */
function turnInModel(pose: Pose, bone: number, parent: number, turn: Floats): void {
  qMul(W, bone * 4, W, parent * 4, pose, bone * 4);
  qMul(q, 8, turn, 0, W, bone * 4);
  for (let i = 0; i < 4; i++) W[bone * 4 + i] = q[8 + i]!;
  qLocal(pose, bone * 4, W, parent * 4, W, bone * 4);
}

/** Breath on top of gaits and held poses. `phase` 0..1 = one breath, `depth` 1 = at rest, 3 = after a sprint. */
export function breathe(pose: Pose, phase: number, depth: number): void {
  const a = Math.sin(phase * Math.PI * 2) * depth * DEG;
  turnLocal(pose, B.chest, 1, 0, 0, 0.8 * a);
  turnLocal(pose, B.neck, 1, 0, 0, -0.7 * a);
  turnLocal(pose, B['shoulder.l'], 0, 0, 1, -0.9 * a);
  turnLocal(pose, B['shoulder.r'], 0, 0, 1, 0.9 * a);
}

/**
 * Leans the whole body about the point on the ground under it: into a turn (`side`, radians, + = left), against speed
 * and slope (`forward`). Soles stay flat, the head keeps two thirds of its horizon.
 */
export function lean(pose: Pose, rig: Rig, side: number, forward: number): void {
  if (Math.abs(side) + Math.abs(forward) < 0.002) return;
  solveSkeleton(pose, rig, P, W);
  qAxis(q, 0, 0, 0, 1, side);
  qAxis(q, 4, 1, 0, 0, -forward);
  qMul(q, 12, q, 0, q, 4);
  const x = P[0]!, y = P[1]!, z = P[2]!;
  qRotate(v, 0, q, 12, x, y, z);
  pose[ROOT] = pose[ROOT]! + v[0]! - x;
  pose[ROOT + 1] = pose[ROOT + 1]! + v[1]! - y;
  pose[ROOT + 2] = pose[ROOT + 2]! + v[2]! - z;
  // Feet keep their direction in the world: take the lean out of the ankle again.
  for (const foot of FEET) {
    const shin = (foot - 1) * 4;
    qMul(q, 0, q, 12, W, shin);
    qLocal(pose, foot * 4, q, 0, W, foot * 4);
  }
  qMul(q, 0, q, 12, W, 0);
  for (let i = 0; i < 4; i++) pose[i] = q[i]!;
  turnLocal(pose, B.neck, 0, 0, 1, -side * 0.33);
  turnLocal(pose, B.head, 0, 0, 1, -side * 0.33);
}
const FEET = [B['foot.l'], B['foot.r']];

/** Turns the upper body with the arms towards a target: aiming up, down and to the side while the legs do something else. Radians, left and up positive. */
export function aimTorso(pose: Pose, rig: Rig, yaw: number, pitch: number, weight = 1): void {
  yaw = clamp(yaw, -70 * DEG, 70 * DEG) * weight;
  pitch = clamp(pitch, -50 * DEG, 50 * DEG) * weight;
  solveSkeleton(pose, rig, P, W, 1);
  // Pitch about the axis across the line of aim.
  const across = Math.cos(yaw), front = -Math.sin(yaw);
  for (const [bone, parent, share] of TORSO) {
    qAxis(q, 0, across, 0, front, pitch * share);
    qAxis(q, 4, 0, 1, 0, yaw * share);
    qMul(q, 12, q, 0, q, 4);
    for (let i = 0; i < 4; i++) turn[i] = q[12 + i]!;
    turnInModel(pose, bone, parent, turn);
  }
}
const TORSO = [[B.spine, B.hips, 0.4], [B.chest, B.spine, 0.6]] as const;
const turn = new Float64Array(4);

/** Share of a look and the most a bone gives, degrees: left and right, up, down. */
const LOOK = [
  { bone: B.chest, parent: B.spine, share: 0.2, side: 20, up: 6, down: 8 },
  { bone: B.neck, parent: B.chest, share: 0.35, side: 28, up: 16, down: 18 },
  { bone: B.head, parent: B.neck, share: 0.45, side: 34, up: 20, down: 22 },
] as const;
const SIDE = LOOK.reduce((s, l) => s + l.side, 0) * DEG, UP = LOOK.reduce((s, l) => s + l.up, 0) * DEG, DOWN = LOOK.reduce((s, l) => s + l.down, 0) * DEG;

/**
 * Eyes on something. The head turns first and fast, the chest follows a little; what lies too far behind is let go.
 * One instance per person.
 */
export class Gaze {
  /** Model space; null = straight ahead, as the clip wants. */
  target: { x: number; y: number; z: number } | null = null;
  /** Fastest turn of the head, radians per second. */
  speed = 5;
  #yaw = 0;
  #pitch = 0;
  #weight = 0;

  update(pose: Pose, rig: Rig, dt: number): void {
    const { target } = this;
    if (!target && this.#weight <= 0) return;
    solveSkeleton(pose, rig, P, W, 6);
    const h = B.head * 3;
    // Where the clip looks already.
    qRotate(v, 0, W, B.head * 4, 0, 0, -1);
    const nowYaw = Math.atan2(-v[0]!, -v[2]!), nowPitch = Math.asin(clamp(v[1]!, -1, 1));
    let seen = false, yaw = this.#yaw, pitch = this.#pitch;
    if (target) {
      const dx = target.x - P[h]!, dy = target.y - (P[h + 1]! + 0.07 * rig.scale), dz = target.z - P[h + 2]!;
      yaw = Math.atan2(-dx, -dz);
      pitch = Math.atan2(dy, Math.hypot(dx, dz));
      // Past 110 degrees nobody looks over the shoulder for long.
      seen = Math.abs(yaw) < 110 * DEG;
    }
    if (this.#weight <= 0) {
      this.#yaw = nowYaw;
      this.#pitch = nowPitch;
    }
    this.#weight = clamp(this.#weight + (seen ? dt : -dt) * 4, 0, 1);
    if (seen) {
      const most = this.speed * dt, easy = 1 - Math.exp(-dt * 9);
      this.#yaw += clamp((yaw - this.#yaw) * easy, -most, most);
      this.#pitch += clamp((pitch - this.#pitch) * easy, -most, most);
    }
    const w = this.#weight * this.#weight * (3 - 2 * this.#weight);
    let restYaw = clamp((this.#yaw - nowYaw) * w, -SIDE, SIDE), restPitch = clamp((this.#pitch - nowPitch) * w, -DOWN, UP);
    // The head brings its own part of the clip along: nothing goes past the range of the neck.
    const front = nowYaw, sides = clamp(front + restYaw, -SIDE, SIDE) - front;
    restYaw = Math.sign(sides) === Math.sign(restYaw) ? sides : 0;
    let share = 1;
    for (const l of LOOK) {
      const part = l.share / share, side = l.side * DEG;
      const y = clamp(restYaw * part, -side, side), p = clamp(restPitch * part, -l.down * DEG, l.up * DEG);
      restYaw -= y;
      restPitch -= p;
      share -= l.share;
      const facing = nowYaw + restYaw;
      qAxis(q, 0, Math.cos(facing), 0, -Math.sin(facing), p);
      qAxis(q, 4, 0, 1, 0, y);
      qMul(q, 12, q, 0, q, 4);
      for (let i = 0; i < 4; i++) turn[i] = q[12 + i]!;
      turnInModel(pose, l.bone, l.parent, turn);
    }
  }
}

/** A blow: the trunk gives way in its direction and swings back. Works on top of any clip, one instance per person. */
export class Recoil {
  readonly #angle = new Float64Array(2);
  readonly #speed = new Float64Array(2);
  #twist = 0;
  #twistSpeed = 0;

  /** Push direction in model space (x right, z back); `strength` 1 = a hard punch. `side` -1..1 = how far right of the middle it hit. */
  hit(x: number, z: number, strength: number, side = 0): void {
    const n = strength / (Math.hypot(x, z) || 1);
    this.#speed[0] = this.#speed[0]! + z * n * 13;
    this.#speed[1] = this.#speed[1]! - x * n * 13;
    this.#twistSpeed += -side * z * n * 12;
  }

  update(pose: Pose, dt: number): void {
    const a = this.#angle, s = this.#speed;
    if (Math.abs(a[0]!) + Math.abs(a[1]!) + Math.abs(s[0]!) + Math.abs(s[1]!) + Math.abs(this.#twist) + Math.abs(this.#twistSpeed) < 1e-3) return;
    // Spring with 2.4 swings a second, a bit under critical damping; steps short enough for slow frames.
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      for (let i = 0; i < 2; i++) {
        s[i] = s[i]! + (-230 * a[i]! - 20 * s[i]!) * h;
        a[i] = clamp(a[i]! + s[i]! * h, -0.5, 0.5);
      }
      this.#twistSpeed += (-230 * this.#twist - 20 * this.#twistSpeed) * h;
      this.#twist = clamp(this.#twist + this.#twistSpeed * h, -0.4, 0.4);
    }
    // Pushed back = the chest leans back, the head comes later and nods against it.
    for (let i = 0; i < 2; i++) {
      const bone = i ? B.chest : B.spine;
      turnLocal(pose, bone, 1, 0, 0, a[0]! * 0.5);
      turnLocal(pose, bone, 0, 0, 1, a[1]! * 0.5);
      turnLocal(pose, bone, 0, 1, 0, this.#twist * 0.5);
    }
    turnLocal(pose, B.neck, 1, 0, 0, -a[0]! * 0.7);
    turnLocal(pose, B.head, 1, 0, 0, -a[0]! * 0.4);
    turnLocal(pose, B.neck, 0, 0, 1, -a[1]! * 0.7);
  }
}
