/**
 * One animal whose bones are computed on the main thread: the hand that strokes it has to know where its fur is, and it has
 * to feel the hand. The matrices are a clip out of the motion texture, a pose that answers the hand, or something between;
 * the shader gets exactly the same numbers, so a point found here lies on the fur in the picture.
 */
import { DataUtils } from 'three/webgpu';
import type { AnimalKind } from '@contracts/ext/animals.ts';
import { BeastPoser } from '../pose/beast-pose.ts';
import { styleOf, type Style } from '../pose/beast-clips.ts';
import { BEAST, boneCount } from '../rig/bones.ts';
import { beastJoints, beastMesh, BEASTS, RINGS } from '../shape/beast.ts';
import type { AnimalMesh } from '../shape/weave.ts';
import { toHalf } from '../half.ts';
import { feelPose, type Feel, type Posture } from './feel.ts';

export const LIVE_FLOATS = boneCount.beast * 12;
/** Vertices of one ring of the trunk; the last one closes it. */
export const COLS = 17;

/** Place of the animal in the world, as in `AnimalFrame`. */
export interface Stand { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; scale: number; lookYaw: number; lookPitch: number }

export class LiveBeast {
  readonly kind: AnimalKind;
  /** Rows of three times four numbers per bone, as the shader reads them. */
  readonly bones = new Float32Array(LIVE_FLOATS);
  readonly #poser: BeastPoser;
  readonly #style: Style;
  readonly #mesh: AnimalMesh;
  readonly #neck: readonly [number, number, number];
  /** Vertices of the trunk in the world, rings of `COLS`, and their normals. */
  readonly skin: Float32Array;
  readonly #normal: Float32Array;
  readonly #count: number;
  readonly #motion: Uint16Array;
  readonly #answer = new Float32Array(LIVE_FLOATS);
  readonly #before = new Float32Array(LIVE_FLOATS);
  readonly #body = new Float64Array(12);
  #fade = 1;
  #fadeSeconds = 1;

  /** `motion` = the half floats of the baked family. */
  constructor(kind: AnimalKind, motion: Uint16Array) {
    this.kind = kind;
    this.#poser = new BeastPoser(kind);
    this.#style = styleOf(this.#poser, kind);
    this.#mesh = beastMesh(BEASTS[kind]!, 0);
    this.#neck = beastJoints(BEASTS[kind]!)[BEAST.neck]! as [number, number, number];
    this.#motion = motion;
    // The body is the first patch: a closing ring, the rings, a closing ring.
    this.#count = (RINGS[0]!.length + 2) * COLS;
    this.skin = new Float32Array(this.#count * 3);
    this.#normal = new Float32Array(this.#count * 3);
  }

  /** The clip as the shader would draw it. */
  #clip(out: Float32Array, row: number, oldRow: number, blend: number): void {
    const m = this.#motion, half = DataUtils.fromHalfFloat;
    for (const [r, k] of [[row, 1 - blend], [oldRow, blend]] as const) {
      const a = Math.floor(r) * LIVE_FLOATS, b = Math.min(a + LIVE_FLOATS, m.length - LIVE_FLOATS), t = r - Math.floor(r);
      for (let i = 0; i < LIVE_FLOATS; i++) out[i] = (r === row ? 0 : out[i]!) + k * (half(m[a + i]!) * (1 - t) + half(m[b + i]!) * t);
      if (blend === 0) break;
    }
  }

  /** From now on another posture: the old one fades into it. */
  change(seconds: number): void {
    this.#before.set(this.#answer);
    this.#fade = 0;
    this.#fadeSeconds = seconds;
  }

  /** Share of a change that is done, 0..1. */
  get settled(): number {
    return this.#fade;
  }

  /** `weight` 0 = the clip, 1 = the pose that answers. `t` = seconds. */
  pose(dt: number, clip: { row: number; oldRow: number; blend: number }, posture: Posture, feel: Feel, t: number, side: 1 | -1, weight: number): void {
    const { bones } = this;
    this.#fade = Math.min(1, this.#fade + dt / this.#fadeSeconds);
    if (weight < 1) this.#clip(bones, clip.row, clip.oldRow, clip.blend);
    if (weight <= 0) return;
    const a = this.#answer, f = this.#fade * this.#fade * (3 - 2 * this.#fade);
    this.#poser.pose(feelPose(posture, this.#style, feel, t, side));
    this.#poser.skeleton.write(a, 0);
    if (f < 1) for (let i = 0; i < LIVE_FLOATS; i++) a[i] = this.#before[i]! + (a[i]! - this.#before[i]!) * f;
    if (weight >= 1) bones.set(a);
    else for (let i = 0; i < LIVE_FLOATS; i++) bones[i] = bones[i]! + (a[i]! - bones[i]!) * weight;
  }

  /** Puts the trunk into the world: the same steps as in `gpu/material.ts`. */
  place(s: Stand): void {
    const cr = Math.cos(s.roll), sr = Math.sin(s.roll), cp = Math.cos(s.pitch), sp = Math.sin(s.pitch), cw = Math.cos(s.yaw), sw = Math.sin(s.yaw), B = this.#body, k = s.scale;
    // yaw * pitch * roll, column by column
    const col = (x: number, y: number, z: number, o: number): void => {
      const x1 = x * cr - y * sr, y1 = x * sr + y * cr, y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;
      B[o] = (x1 * cw + z2 * sw) * k;
      B[o + 1] = y2 * k;
      B[o + 2] = (z2 * cw - x1 * sw) * k;
    };
    col(1, 0, 0, 0);
    col(0, 1, 0, 3);
    col(0, 0, 1, 6);
    B[9] = s.x;
    B[10] = s.y;
    B[11] = s.z;
    const { positions, normals, skin, head } = this.#mesh, m = this.bones, [nx, ny, nz] = this.#neck;
    for (let v = 0; v < this.#count; v++) {
      const h = head[v]!, yaw = s.lookYaw * h, tilt = s.lookPitch * h, cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(tilt), sx = Math.sin(tilt);
      const w = skin[v * 4 + 2]!, b0 = skin[v * 4]! * 12, b1 = skin[v * 4 + 1]! * 12;
      for (const [from, to, at] of [[positions, this.skin, 1], [normals, this.#normal, 0]] as const) {
        const px = from[v * 3]! - nx * at, py = from[v * 3 + 1]! - ny * at, pz = from[v * 3 + 2]! - nz * at;
        const y = py * cx - pz * sx, z = py * sx + pz * cx, x = px * cy + z * sy + nx * at, yy = y + ny * at, zz = z * cy - px * sy + nz * at;
        let qx = 0, qy = 0, qz = 0;
        for (let j = 0; j < 2; j++) {
          const b = j ? b1 : b0, g = j ? w : 1 - w;
          if (g === 0) continue;
          qx += g * (m[b]! * x + m[b + 1]! * yy + m[b + 2]! * zz + m[b + 3]! * at);
          qy += g * (m[b + 4]! * x + m[b + 5]! * yy + m[b + 6]! * zz + m[b + 7]! * at);
          qz += g * (m[b + 8]! * x + m[b + 9]! * yy + m[b + 10]! * zz + m[b + 11]! * at);
        }
        const o = v * 3, rx = B[0]! * qx + B[3]! * qy + B[6]! * qz, ry = B[1]! * qx + B[4]! * qy + B[7]! * qz, rz = B[2]! * qx + B[5]! * qy + B[8]! * qz;
        const n = at ? 1 : 1 / (Math.hypot(rx, ry, rz) || 1);
        to[o] = rx * n + B[9]! * at;
        to[o + 1] = ry * n + B[10]! * at;
        to[o + 2] = rz * n + B[11]! * at;
      }
    }
  }

  /**
   * A point on the fur. `s` = place along the trunk: 2 hip, 4 waist, 7 shoulder, 9 neck, 11 nape, 12 skull, 14 eyes, 17 nose.
   * `angle` = around it: 0 on top, positive to its right, pi underneath. `out` = place and normal.
   */
  surface(s: number, angle: number, out: Float64Array): void {
    const rings = RINGS[0]!;
    let r = 0;
    while (r < rings.length - 2 && rings[r + 1]! < s) r++;
    const u = Math.min(Math.max((s - rings[r]!) / (rings[r + 1]! - rings[r]!), 0), 1);
    // Column 0 lies underneath, column 8 on top; angles of the shape run the same way round.
    const turn = (((angle / (Math.PI * 2) + 0.5) % 1) + 1) % 1, c = turn * (COLS - 1), c0 = Math.min(Math.floor(c), COLS - 2), v = c - c0, row = (r + 1) * COLS + c0;
    for (let i = 0; i < 3; i++) {
      const at = (from: Float32Array): number => {
        const a = from[row * 3 + i]!, b = from[(row + 1) * 3 + i]!, d = from[(row + COLS) * 3 + i]!, e = from[(row + COLS + 1) * 3 + i]!;
        return (a * (1 - v) + b * v) * (1 - u) + (d * (1 - v) + e * v) * u;
      };
      out[i] = at(this.skin);
      out[3 + i] = at(this.#normal);
    }
    const n = 1 / (Math.hypot(out[3]!, out[4]!, out[5]!) || 1);
    out[3] = out[3]! * n;
    out[4] = out[4]! * n;
    out[5] = out[5]! * n;
  }

  /** Metres from a point to the fur of the trunk, negative inside; exact enough within a hand's breadth. */
  distance(x: number, y: number, z: number): number {
    const p = this.skin, n = this.#normal;
    let best = Infinity, at = 0;
    for (let o = COLS * 3; o < (this.#count - COLS) * 3; o += 3) {
      const dx = x - p[o]!, dy = y - p[o + 1]!, dz = z - p[o + 2]!, d = dx * dx + dy * dy + dz * dz;
      if (d < best) {
        best = d;
        at = o;
      }
    }
    return (x - p[at]!) * n[at]! + (y - p[at + 1]!) * n[at + 1]! + (z - p[at + 2]!) * n[at + 2]!;
  }

  /** Where a joint is in the world: a paw, the jaw. */
  joint(bone: number, out: Float64Array, dx = 0, dy = 0, dz = 0): void {
    const [bx, by, bz] = this.#poser.skeleton.bind[bone]!, m = this.bones, b = bone * 12, B = this.#body, x = bx + dx, y = by + dy, z = bz + dz;
    const qx = m[b]! * x + m[b + 1]! * y + m[b + 2]! * z + m[b + 3]!, qy = m[b + 4]! * x + m[b + 5]! * y + m[b + 6]! * z + m[b + 7]!, qz = m[b + 8]! * x + m[b + 9]! * y + m[b + 10]! * z + m[b + 11]!;
    for (let i = 0; i < 3; i++) out[i] = B[i]! * qx + B[3 + i]! * qy + B[6 + i]! * qz + B[9 + i]!;
  }

  /** The row for the shader. */
  write(out: Uint16Array, offset: number): void {
    for (let i = 0; i < LIVE_FLOATS; i++) out[offset + i] = toHalf(this.bones[i]!);
  }
}
