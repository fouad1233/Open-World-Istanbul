/** Finds an inner layer that comes through the cloth above it, in any pose. Plain arrays, no three.js: tests and `tools/human/settle.ts` use it. */
import { ClipLibrary, createPose, makeRig, sampleClip, writeMatrices, type ClipId } from '../motion/index.ts';
import { boneIndex, BONE_COUNT, BONES } from '../skeleton.ts';
import type { PersonArrays } from '../types.ts';

/** What a player sees most: [clip, moment 0..1]. `null` = canonical pose. */
export const POSES: readonly (readonly [clip: ClipId, at: number] | null)[] = [
  null, ['idle', 0.3], ['walk', 0], ['walk', 0.25], ['walk', 0.5], ['walk', 0.75], ['run', 0], ['run', 0.25], ['run', 0.5], ['run', 0.75],
  ['sit-drive', 0.3], ['pet.kneel', 0.5], ['pet.squat', 0.5], ['aim', 0.5], ['hands-up', 0.5],
];
/** Numbers in `POSES`: sitting and kneeling, the lap rises in front of the hem. That is right, and no fault of the trousers. */
export const FOLDED: readonly number[] = [10, 11, 12];
export const poseName = (p: (typeof POSES)[number]): string => (p ? `${p[0]}@${p[1]}` : 'canonical');

/** 26 x 12 numbers per pose of `POSES`, for this body. */
export function matricesOf(body: Pick<PersonArrays, 'joints' | 'inverseBind'>): Float32Array[] {
  const rig = makeRig(body.joints), library = new ClipLibrary(rig);
  return POSES.map((p) => {
    const pose = createPose(), out = new Float32Array(BONE_COUNT * 12);
    if (p) sampleClip(pose, library.get(p[0]), p[1]);
    writeMatrices(out, 0, pose, rig, body.inverseBind);
    return out;
  });
}

export interface Skinned {
  readonly position: Float32Array;
  /** Not of unit length. */
  readonly normal: Float32Array;
}

/** Joints and weights: four per vertex. `n`: numbers per normal in `normal`. */
export function skinned(position: Float32Array, normal: ArrayLike<number>, n: number, joint: Uint8Array, weight: Uint8Array, m: Float32Array): Skinned {
  const count = position.length / 3, x = new Float32Array(position.length), d = new Float32Array(position.length);
  for (let v = 0; v < count; v++) {
    const p = v * 3, q = v * n, a = position[p]!, b = position[p + 1]!, c = position[p + 2]!, e = normal[q]!, f = normal[q + 1]!, g = normal[q + 2]!;
    for (let k = v * 4; k < v * 4 + 4; k++) {
      const w = weight[k]! / 255, o = joint[k]! * 12;
      if (w === 0) continue;
      for (let r = 0; r < 3; r++) {
        const i = o + r * 4;
        x[p + r] = x[p + r]! + w * (m[i]! * a + m[i + 1]! * b + m[i + 2]! * c + m[i + 3]!);
        d[p + r] = d[p + r]! + w * (m[i]! * e + m[i + 1]! * f + m[i + 2]! * g);
      }
    }
  }
  return { position: x, normal: d };
}

const ARM = BONES.map(([name]) => /^(upperarm|forearm|hand|fingers|thumb)/.test(name));
/** 0..1 per vertex: how much of it hangs on the arms. A sleeve never covers the chest it happens to touch. */
export function armOf(joint: Uint8Array, weight: Uint8Array): Float32Array {
  const out = new Float32Array(joint.length / 4);
  for (let i = 0; i < joint.length; i++) if (ARM[joint[i]!]) out[i >> 2] = out[i >> 2]! + weight[i]! / 255;
  return out;
}

const LIMB = BONES.map(([name], i) => ARM[i]! || /^(thigh|shin|foot|toes)/.test(name));
/** 0..1 per vertex: how much of it hangs on arms and legs. */
export function limbOf(joint: Uint8Array, weight: Uint8Array): Float32Array {
  const out = new Float32Array(joint.length / 4);
  for (let i = 0; i < joint.length; i++) if (LIMB[joint[i]!]) out[i >> 2] = out[i >> 2]! + weight[i]! / 255;
  return out;
}

/**
 * Which way is outwards, also inside of folded hems and collars: unit normals that agree with their neighbours and lead away from the body.
 * Triangles `from`..`to` of `index`; `weld` = first vertex at the same place; `n` = numbers per normal; `axis` = z of the spine.
 */
export function outwards(index: ArrayLike<number>, from: number, to: number, weld: ArrayLike<number>, x: Float32Array, normal: ArrayLike<number>, n: number, limb: Float32Array, axis: number): Float32Array {
  const count = x.length / 3, sum = new Float32Array(x.length);
  let d = new Float32Array(x.length);
  for (let v = 0; v < count; v++) {
    const p = v * 3, q = v * n, a = x[p]!, c = x[p + 2]! - axis, l = Math.hypot(normal[q]!, normal[q + 1]!, normal[q + 2]!) || 1;
    const turn = limb[v]! < 0.4 && a * normal[q]! + c * normal[q + 2]! < -0.25 * l * Math.hypot(a, c) ? -1 : 1;
    for (let k = 0; k < 3; k++) d[p + k] = (normal[q + k]! / l) * turn;
  }
  for (let round = 0; round < 4; round++) {
    sum.fill(0);
    for (let i = from; i < to; i += 3) for (let k = 0; k < 3; k++) {
      const v = weld[index[i + k]!]! * 3, a = weld[index[i + ((k + 1) % 3)]!]! * 3;
      for (let m = 0; m < 3; m++) sum[v + m] = sum[v + m]! + d[a + m]!;
    }
    const e = new Float32Array(x.length);
    for (let i = from; i < to; i++) {
      const v = index[i]!, p = v * 3, o = weld[v]! * 3, l = Math.hypot(sum[o]!, sum[o + 1]!, sum[o + 2]!) || 1;
      let w = 0;
      for (let k = 0; k < 3; k++) w += (e[p + k] = 0.35 * d[o + k]! + (0.65 * sum[o + k]!) / l) ** 2;
      for (let k = 0; k < 3; k++) e[p + k] = e[p + k]! / (Math.sqrt(w) || 1);
    }
    d = e;
  }
  return d;
}

const CELL = 0.03, SIZE = 256, HALF = 128;
const cell = (x: number): number => Math.floor(x / CELL) + HALF;

/** Triangles of the outer layer in one pose, sorted into cubes of 3 cm. */
export class Sheets {
  readonly #cells = new Map<number, number[]>();
  /** Per triangle: corner a, edges b-a and c-a, unit normal, arm. */
  readonly #data: Float32Array;
  readonly #seen: Uint32Array;
  #turn = 0;

  constructor(index: ArrayLike<number>, from: number, to: number, x: Float32Array, arm: Float32Array) {
    const n = (to - from) / 3, d = (this.#data = new Float32Array(n * 13));
    this.#seen = new Uint32Array(n);
    for (let t = 0; t < n; t++) {
      const [a, b, c] = [index[from + t * 3]! * 3, index[from + t * 3 + 1]! * 3, index[from + t * 3 + 2]! * 3] as const, o = t * 13, low = [0, 0, 0], high = [0, 0, 0];
      for (let k = 0; k < 3; k++) {
        d[o + k] = x[a + k]!;
        d[o + 3 + k] = x[b + k]! - x[a + k]!;
        d[o + 6 + k] = x[c + k]! - x[a + k]!;
        low[k] = cell(Math.min(x[a + k]!, x[b + k]!, x[c + k]!));
        high[k] = cell(Math.max(x[a + k]!, x[b + k]!, x[c + k]!));
      }
      const nx = d[o + 4]! * d[o + 8]! - d[o + 5]! * d[o + 7]!, ny = d[o + 5]! * d[o + 6]! - d[o + 3]! * d[o + 8]!, nz = d[o + 3]! * d[o + 7]! - d[o + 4]! * d[o + 6]!, l = Math.hypot(nx, ny, nz);
      if (l < 1e-10) continue;
      d.set([nx / l, ny / l, nz / l, (arm[a / 3]! + arm[b / 3]! + arm[c / 3]!) / 3], o + 9);
      for (let i = low[0]!; i <= high[0]!; i++) for (let j = low[1]!; j <= high[1]!; j++) for (let k = low[2]!; k <= high[2]!; k++) {
        const key = (i * SIZE + j) * SIZE + k, list = this.#cells.get(key);
        if (list) list.push(t);
        else this.#cells.set(key, [t]);
      }
    }
  }

  /**
   * How far the point (px, py, pz) lies outside of the cloth, along its unit normal (nx, ny, nz): > 0 outside, < 0 below, NaN = no cloth between `deep` below and `high` above.
   * A point below any sheet counts as covered.
   */
  outside(px: number, py: number, pz: number, nx: number, ny: number, nz: number, arm: number, deep: number, high: number): number {
    const d = this.#data, seen = this.#seen, turn = ++this.#turn;
    let nearest = Infinity, below = -Infinity;
    const range = (p: number, n: number): [number, number] => { const a = p - n * deep, b = p + n * high; return [cell(Math.min(a, b)), cell(Math.max(a, b))]; };
    const [x0, x1] = range(px, nx), [y0, y1] = range(py, ny), [z0, z1] = range(pz, nz);
    for (let i = x0; i <= x1; i++) for (let j = y0; j <= y1; j++) for (let k = z0; k <= z1; k++) {
      const list = this.#cells.get((i * SIZE + j) * SIZE + k);
      if (!list) continue;
      for (const t of list) {
        if (seen[t] === turn) continue;
        seen[t] = turn;
        const o = t * 13, facing = d[o + 9]! * nx + d[o + 10]! * ny + d[o + 11]! * nz;
        if (facing < 0.2 || Math.abs(d[o + 12]! - arm) > 0.5) continue;
        const ax = d[o]! - px, ay = d[o + 1]! - py, az = d[o + 2]! - pz, s = (ax * d[o + 9]! + ay * d[o + 10]! + az * d[o + 11]!) / facing;
        if (s < -deep || s > high) continue;
        // Barycentric coordinates of the hit.
        const qx = nx * s - ax, qy = ny * s - ay, qz = nz * s - az, ux = d[o + 3]!, uy = d[o + 4]!, uz = d[o + 5]!, vx = d[o + 6]!, vy = d[o + 7]!, vz = d[o + 8]!;
        const uu = ux * ux + uy * uy + uz * uz, uv = ux * vx + uy * vy + uz * vz, vv = vx * vx + vy * vy + vz * vz, qu = qx * ux + qy * uy + qz * uz, qv = qx * vx + qy * vy + qz * vz;
        const det = uu * vv - uv * uv, b = (qu * vv - qv * uv) / det, c = (qv * uu - qu * uv) / det;
        if (b < -1e-4 || c < -1e-4 || b + c > 1.0001) continue;
        // Two layers that rub each other are nearly parallel; other sheets below are the far side of an opening.
        if (s >= 0) nearest = Math.min(nearest, s);
        else if (facing > 0.5) below = Math.max(below, s);
      }
    }
    return nearest < Infinity ? -nearest : below > -Infinity ? -below : NaN;
  }
}

/** Corners, middles of the edges, middle: where a triangle is tested. */
export const SAMPLES: readonly (readonly [number, number, number])[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [1 / 3, 1 / 3, 1 / 3]];

/** Metres below and above a point where cloth is looked for. */
export const DEEP = 0.03, HIGH = 0.08;

/** Metres from an open edge of the upper layer where the lower one may already be in front: a neck in a neckline, a leg in a hem. */
const EDGE = 0.02;
/** Shirts whose collar lies on top of a vest, and how far below the neck joint it reaches. */
const COLLARED: readonly string[] = ['shirt', 'tucked_shirt'], COLLAR = 0.1;

/** End points (6 numbers each) of the edges that only one triangle has. */
function openEdges(index: ArrayLike<number>, from: number, to: number, weld: ArrayLike<number>, x: Float32Array): number[] {
  const once = new Map<number, [number, number]>();
  for (let i = from; i < to; i++) {
    const a = index[i]!, b = index[(i - from) % 3 === 2 ? i - 2 : i + 1]!, u = weld[a]!, v = weld[b]!, key = Math.min(u, v) * 65536 + Math.max(u, v);
    if (u === v) continue;
    if (once.has(key)) once.delete(key);
    else once.set(key, [a, b]);
  }
  return [...once.values()].flatMap(([a, b]) => [x[a * 3]!, x[a * 3 + 1]!, x[a * 3 + 2]!, x[b * 3]!, x[b * 3 + 1]!, x[b * 3 + 2]!]);
}

function nearEdge(e: readonly number[], p: readonly number[]): boolean {
  for (let i = 0; i < e.length; i += 6) {
    const ux = e[i + 3]! - e[i]!, uy = e[i + 4]! - e[i + 1]!, uz = e[i + 5]! - e[i + 2]!, qx = p[0]! - e[i]!, qy = p[1]! - e[i + 1]!, qz = p[2]! - e[i + 2]!;
    const t = Math.min(1, Math.max(0, (qx * ux + qy * uy + qz * uz) / (ux * ux + uy * uy + uz * uz || 1)));
    if ((qx - t * ux) ** 2 + (qy - t * uy) ** 2 + (qz - t * uz) ** 2 < EDGE * EDGE) return true;
  }
  return false;
}

export interface Poke {
  readonly inner: string;
  readonly outer: string;
  /** Bone that moves the worst place. */
  readonly bone: string;
  readonly pose: string;
  readonly metres: number;
  /** Canonical height above the ground, metres. */
  readonly height: number;
  /** Triangles that come through anywhere in this pose. */
  readonly triangles: number;
}

/** Inner layers that lie more than `slack` metres outside of a garment that covers them; one entry per pair and pose. `over`: inner part -> garments that may lie over it. */
export function pokes(body: PersonArrays, matrices: readonly Float32Array[], over: (part: string) => readonly string[], slack: number): Poke[] {
  const out: Poke[] = [], arm = armOf(body.joint, body.weight), x = { p: [0, 0, 0], n: [0, 0, 0] }, count = body.position.length / 3;
  // Vertices at one place, part by part.
  const weld = new Uint16Array(count), limb = limbOf(body.joint, body.weight), outside = new Float32Array(count * 3);
  for (const { from, to } of body.parts) {
    const first = new Map<string, number>();
    for (let i = from; i < to; i++) {
      const v = body.index[i]!, key = [0, 1, 2].map((k) => Math.round(body.position[v * 3 + k]! * 1e5)).join();
      if (!first.has(key)) first.set(key, v);
      weld[v] = first.get(key)!;
    }
    const d = outwards(body.index, from, to, weld, body.position, body.normal, 4, limb, body.joints[boneIndex.neck * 3 + 2]!);
    for (let i = from; i < to; i++) for (let k = body.index[i]! * 3, end = k + 3; k < end; k++) outside[k] = d[k]!;
  }
  matrices.forEach((m, pose) => {
    const s = skinned(body.position, outside, 3, body.joint, body.weight, m), sheets = new Map<string, Sheets>();
    for (const inner of body.parts) for (const outer of body.parts) {
      if (!over(inner.name).includes(outer.name)) continue;
      let sheet = sheets.get(outer.name);
      if (!sheet) sheets.set(outer.name, (sheet = new Sheets(body.index, outer.from, outer.to, s.position, arm)));
      let worst = slack, at = 0, triangles = 0, edges: number[] | undefined;
      const top = COLLARED.includes(inner.name) ? body.joints[boneIndex.neck * 3 + 1]! - COLLAR : Infinity;
      for (let i = inner.from; i < inner.to; i += 3) {
        let through = false;
        if (body.position[body.index[i]! * 3 + 1]! > top) continue;
        for (const w of SAMPLES) {
          let a = 0;
          x.p.fill(0);
          x.n.fill(0);
          for (let c = 0; c < 3; c++) {
            const v = body.index[i + c]!;
            a += w[c]! * arm[v]!;
            for (let k = 0; k < 3; k++) {
              x.p[k] = x.p[k]! + w[c]! * s.position[v * 3 + k]!;
              x.n[k] = x.n[k]! + w[c]! * s.normal[v * 3 + k]!;
            }
          }
          const l = Math.hypot(x.n[0]!, x.n[1]!, x.n[2]!) || 1, d = sheet.outside(x.p[0]!, x.p[1]!, x.p[2]!, x.n[0]! / l, x.n[1]! / l, x.n[2]! / l, a, DEEP, HIGH);
          if (!(d > slack) || nearEdge((edges ??= openEdges(body.index, outer.from, outer.to, weld, s.position)), x.p)) continue;
          through = true;
          if (d > worst) [worst, at] = [d, body.index[i]!];
        }
        if (through) triangles++;
      }
      if (triangles) out.push({ inner: inner.name, outer: outer.name, bone: BONES[body.joint[at * 4]!]![0], pose: poseName(POSES[pose]!), metres: worst, height: body.position[at * 3 + 1]!, triangles });
    }
  });
  return out;
}
