/** Does somebody on a seat stick through the bodywork? Skinned vertices of the real body against the real triangles of the vehicle. */
import { BONE_COUNT, boneIndex as B, BONES } from '@kit/person/skeleton.ts';
import { solveSkeleton, type Pose, type Rig } from '@kit/person/motion/index.ts';
import { qRotate } from '@kit/person/motion/quat.ts';
import { point } from '@kit/model/matrix.ts';
import type { PersonShape } from '@kit/person/types.ts';
import type { VehicleModel } from '@contracts/ext/vehicles.ts';
import { restMatrices } from '../model-parts.ts';

export type Part = 'head' | 'arms' | 'knees' | 'feet';
export const PARTS: readonly Part[] = ['head', 'arms', 'knees', 'feet'];
/** Metres the worst vertex of each part lies behind a surface, and which surface. */
export type Clash = Record<Part, number> & { /** Metres the worst vertex is outside, with nothing but air around it. */ outside: number; where: string };

/** Triangles of a whole vehicle, 9 numbers each, in its own frame. */
export interface Soup { readonly at: Float32Array; readonly node: readonly string[]; readonly glass: readonly boolean[]; /** High backrests, high roof. */ readonly tall: boolean }

/** `without` = nodes that are out of the way, such as open doors. */
export function soupOf({ data }: VehicleModel, without?: RegExp): Soup {
  const rest = restMatrices(data.nodes), at: number[] = [], node: string[] = [], glass: boolean[] = [];
  for (const n of data.nodes) for (const [look, mesh] of Object.entries(without?.test(n.name) ? {} : n.meshes)) {
    const m = rest.get(n.name)!, { positions: p, indices } = mesh;
    for (let i = 0; i < indices.length; i += 3) {
      for (let k = 0; k < 3; k++) at.push(...point(m, p[indices[i + k]! * 3]!, p[indices[i + k]! * 3 + 1]!, p[indices[i + k]! * 3 + 2]!));
      node.push(n.name.replace('/glass', ''));
      glass.push(look === 'glass');
    }
  }
  return { at: Float32Array.from(at), node, glass, tall: data.bounds.max[1] > 2.3 };
}

/** Bone where the tested part of a limb begins and the one it hangs on. */
const PART: Partial<Record<(typeof BONES)[number][0], Part>> = {
  neck: 'head', head: 'head', jaw: 'head',
  'upperarm.l': 'arms', 'forearm.l': 'arms', 'hand.l': 'arms', 'upperarm.r': 'arms', 'forearm.r': 'arms', 'hand.r': 'arms',
  'thigh.l': 'knees', 'thigh.r': 'knees', 'shin.l': 'knees', 'shin.r': 'knees', 'foot.l': 'feet', 'foot.r': 'feet', 'toes.l': 'feet', 'toes.r': 'feet',
};
const CHILD: Readonly<Record<number, number>> = { [B['upperarm.l']]: B['forearm.l'], [B['forearm.l']]: B['hand.l'], [B['upperarm.r']]: B['forearm.r'], [B['forearm.r']]: B['hand.r'], [B['thigh.l']]: B['shin.l'], [B['shin.l']]: B['foot.l'], [B['thigh.r']]: B['shin.r'], [B['shin.r']]: B['foot.r'], [B['foot.l']]: B['toes.l'], [B['foot.r']]: B['toes.r'], [B.neck]: B.head };

/** Upholstery gives way: what lies under the thighs or behind the back is no obstacle. */
const soft = (soup: Soup, seat: readonly number[], part: Part, bone: number, from: Float64Array, hit: readonly number[], glass: boolean, knee: number): boolean => {
  if (glass) return false;
  const [x, y, z] = [Math.abs(hit[0]! - seat[0]!), hit[1]! - seat[1]!, hit[2]! - seat[2]!];
  if (x < 0.29 && (y < 0.03 ? z > -0.38 : z > 0.02 && y < (soup.tall ? 1.1 : 0.88) - z * 0.2)) return true;
  if (part === 'head') return hit[2]! > from[2]! - (from[1]! > hit[1]! ? 0.04 : -0.02) && hit[1]! < from[1]! + 0.06;
  if (part === 'arms') return hit[2]! > from[2]! - 0.01 || hit[1]! < from[1]!;
  if (bone === B['thigh.l'] || bone === B['thigh.r']) return hit[1]! < from[1]! + 0.02 || hit[2]! > knee + 0.2;
  if (part === 'knees') return hit[2]! > from[2]! - 0.01;
  return hit[1]! < from[1]! + 0.01 && hit[2]! > from[2]! - 0.1;
};

/** `place` = origin of the figure in the frame of the vehicle, `seat` = `SeatDef.position`, `scale` = size of this person / size of the body, `lift` as in `characters`. */
export function clashOf(soup: Soup, shape: PersonShape, rig: Rig, pose: Pose, place: readonly number[], seat: readonly number[], scale: number, lift: number): Clash {
  const P = new Float64Array(BONE_COUNT * 3), W = new Float64Array(BONE_COUNT * 4), v = new Float64Array(3), out: Clash = { head: 0, arms: 0, knees: 0, feet: 0, outside: 0, where: '' };
  solveSkeleton(pose, rig, P, W);
  const world = (x: number, y: number, z: number): number[] => [x * scale + place[0]!, y * scale + lift + place[1]!, z * scale + place[2]!];
  const g = shape.geometry, at = g.getAttribute('position').array, joint = g.getAttribute('skinIndex').array, weight = g.getAttribute('skinWeight').array, M = shape.inverseBind;
  const J = Array.from({ length: BONE_COUNT }, (_, b) => world(P[b * 3]!, P[b * 3 + 1]!, P[b * 3 + 2]!));
  qRotate(v, 0, W, B.head * 4, 0, 0.09, 0);
  J[B.head] = world(P[B.head * 3]! + v[0]!, P[B.head * 3 + 1]! + v[1]!, P[B.head * 3 + 2]! + v[2]!);
  // Triangles around the seat only.
  const near: number[] = [], lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (const j of J) for (let k = 0; k < 3; k++) lo[k] = Math.min(lo[k]!, j[k]! - 0.25), hi[k] = Math.max(hi[k]!, j[k]! + 0.25);
  const T = soup.at;
  for (let t = 0; t < T.length; t += 9) {
    let away = false;
    for (let k = 0; k < 3 && !away; k++) away = Math.min(T[t + k]!, T[t + 3 + k]!, T[t + 6 + k]!) > hi[k]! || Math.max(T[t + k]!, T[t + 3 + k]!, T[t + 6 + k]!) < lo[k]!;
    if (!away) near.push(t);
  }
  const from = new Float64Array(3);
  const shoot = (part: Part, bone: number, list: readonly number[], to: readonly number[]): void => {
    const dx = to[0]! - from[0]!, dy = to[1]! - from[1]!, dz = to[2]! - from[2]!, length = Math.hypot(dx, dy, dz);
    for (const t of list) {
      const k = cross(T, t, from, dx, dy, dz), deep = length * (1 - k);
      if (k > 1 || deep <= out[part]) continue;
      const i = t / 9, node = soup.node[i]!;
      if (node.startsWith('steering') && part === 'arms') continue;
      const hit = [from[0]! + dx * k, from[1]! + dy * k, from[2]! + dz * k];
      if (soft(soup, seat, part, bone, from, hit, soup.glass[i]!, J[bone + 1]?.[2] ?? 0)) continue;
      if (deep > Math.max(0.01, out.outside) && free(to, dx / length, dy / length, dz / length)) {
        out.outside = deep;
        out.where = `${part} ${soup.glass[i] ? 'glass' : node} ${hit.map((n, a) => (n - (a === 1 ? place[1]! : place[a]!)).toFixed(2)).join(',')}`;
      }
      if (deep > 0.01 && !out.outside && (part === 'head' || !out.where.startsWith('head'))) out.where = `${part} ${soup.glass[i] ? 'glass' : node} ${hit.map((n, a) => (n - place[a]!).toFixed(2)).join(',')}`;
      out[part] = deep;
    }
  };
  /** Nothing more of the vehicle within four metres that way. */
  const free = (to: readonly number[], dx: number, dy: number, dz: number): boolean => {
    const o = Float64Array.from(to);
    for (let t = 0; t < T.length; t += 9) if (cross(T, t, o, dx * 4, dy * 4, dz * 4) <= 1) return false;
    return true;
  };
  // Bones first: a head that is completely outside.
  const closeTo = (a: readonly number[], b: readonly number[], room: number): number[] => near.filter((t) => {
    for (let k = 0; k < 3; k++) if (Math.min(T[t + k]!, T[t + 3 + k]!, T[t + 6 + k]!) > Math.max(a[k]!, b[k]!) + room || Math.max(T[t + k]!, T[t + 3 + k]!, T[t + 6 + k]!) < Math.min(a[k]!, b[k]!) - room) return false;
    return true;
  });
  const lists: number[][] = [];
  for (let b = 0; b < BONE_COUNT; b++) {
    const part = PART[BONES[b]![0]];
    lists.push([]);
    if (!part) continue;
    const parent = J[BONES[b]![1]]!, end = J[CHILD[b] ?? b]!;
    from.set(parent);
    shoot(part, BONES[b]![1], closeTo(parent, J[b]!, 0), J[b]!);
    lists[b] = closeTo(J[b]!, end, 0.24);
  }
  for (let i = 0; i < at.length / 3; i++) {
    let x = 0, y = 0, z = 0, best = 0, bone = 0;
    for (let k = 0; k < 4; k++) {
      const w = weight[i * 4 + k]! / 255, b = joint[i * 4 + k]!, m = b * 16;
      if (!w) continue;
      if (w > best) [best, bone] = [w, b];
      const [a, c, d] = [at[i * 3]!, at[i * 3 + 1]!, at[i * 3 + 2]!];
      qRotate(v, 0, W, b * 4, M[m]! * a + M[m + 4]! * c + M[m + 8]! * d + M[m + 12]!, M[m + 1]! * a + M[m + 5]! * c + M[m + 9]! * d + M[m + 13]!, M[m + 2]! * a + M[m + 6]! * c + M[m + 10]! * d + M[m + 14]!);
      x += w * (v[0]! + P[b * 3]!);
      y += w * (v[1]! + P[b * 3 + 1]!);
      z += w * (v[2]! + P[b * 3 + 2]!);
    }
    if (bone === B['fingers.l'] || bone === B['fingers.r'] || !PART[BONES[bone]![0]]) continue;
    const to = world(x, y, z), a = J[bone]!, e = J[CHILD[bone] ?? bone]!, d = [e[0]! - a[0]!, e[1]! - a[1]!, e[2]! - a[2]!];
    const long = d[0]! ** 2 + d[1]! ** 2 + d[2]! ** 2, k = long ? Math.min(1, Math.max(0, ((to[0]! - a[0]!) * d[0]! + (to[1]! - a[1]!) * d[1]! + (to[2]! - a[2]!) * d[2]!) / long)) : 0;
    for (let n = 0; n < 3; n++) from[n] = a[n]! + d[n]! * k;
    shoot(PART[BONES[bone]![0]]!, bone, lists[bone]!, to);
  }
  return out;
}

/** Share of the way at which a line meets triangle `t`; 2 = never. */
function cross(T: Float32Array, t: number, o: Float64Array, dx: number, dy: number, dz: number): number {
  const ax = T[t]!, ay = T[t + 1]!, az = T[t + 2]!, ux = T[t + 3]! - ax, uy = T[t + 4]! - ay, uz = T[t + 5]! - az, vx = T[t + 6]! - ax, vy = T[t + 7]! - ay, vz = T[t + 8]! - az;
  const px = dy * vz - dz * vy, py = dz * vx - dx * vz, pz = dx * vy - dy * vx, det = ux * px + uy * py + uz * pz;
  if (Math.abs(det) < 1e-12) return 2;
  const sx = o[0]! - ax, sy = o[1]! - ay, sz = o[2]! - az, u = (sx * px + sy * py + sz * pz) / det;
  if (u < 0 || u > 1) return 2;
  const qx = sy * uz - sz * uy, qy = sz * ux - sx * uz, qz = sx * uy - sy * ux, w = (dx * qx + dy * qy + dz * qz) / det;
  if (w < 0 || u + w > 1) return 2;
  const k = (vx * qx + vy * qy + vz * qz) / det;
  return k < 0 || k > 1 ? 2 : k;
}
