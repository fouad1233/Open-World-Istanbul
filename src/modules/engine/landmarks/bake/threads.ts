import type { MeshData } from '@contracts';
import type { SilhouetteMeshes } from '@contracts/ext/landmarks.ts';
import { threadRadius } from '@kit/bridges/thread.ts';
import { MATERIALS } from '@kit/materials/table.ts';
import { bodies } from './coarse.ts';

/** Numbers per thread: start and its radius, end and its radius, linear colour, 1 = shines at night and is not seen by day. */
export const THREAD_STRIDE = 12;
/** Bytes of `thin` count parts of this many metres. */
export const THIN_SPAN = 8;
/** A body counts as thin when it is this many times as long as wide, and its half width in metres is less than `WIDEST`. */
const SLENDER = 4, WIDEST = 6, SHORTEST = 4, UPRIGHT = 0.4;

type P = [number, number, number];
const linear = (v: number): number => (v / 255) ** 2.2;

function piece(out: number[], a: P, ra: number, b: P, rb: number, mesh: MeshData, v: number): void {
  const m = MATERIALS[Math.floor(mesh.materials[v]!)], shines = m && m.emissive > 0 && m.glow === 'night' ? 1 : 0;
  out.push(...a, ra, ...b, rb, linear(mesh.colors[v * 4]!), linear(mesh.colors[v * 4 + 1]!), linear(mesh.colors[v * 4 + 2]!), shines);
}

/** Takes the bars that the builder marked (`thread` of the bridge kit) out of the meshes and returns their middle lines. */
export function takeThreads(meshes: SilhouetteMeshes): number[] {
  const out: number[] = [];
  for (const [cls, mesh] of Object.entries(meshes)) {
    const { positions: p, normals: n, uvs, indices } = mesh, seen = new Set<string>(), kept: number[] = [];
    const middle = (v: number): P => [0, 1, 2].map((k) => p[v * 3 + k]! - n[v * 3 + k]! * threadRadius(uvs[v * 2]!)) as P;
    for (let i = 0; i < indices.length; i += 3) {
      const t = [indices[i]!, indices[i + 1]!, indices[i + 2]!];
      if (!threadRadius(uvs[t[0]! * 2]!)) {
        kept.push(...t);
        continue;
      }
      const m = t.map(middle);
      for (const [j, k] of [[0, 1], [1, 2], [2, 0]] as const) {
        const [a, b] = [m[j]!, m[k]!];
        if (Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 0.05) continue;
        const key = [a, b].map((q) => q.map((c) => Math.round(c * 20)).join()).sort().join('|');
        if (seen.has(key)) continue;
        seen.add(key);
        const r = threadRadius(uvs[t[j]! * 2]!);
        piece(out, a, r, b, r, mesh, t[j]!);
      }
    }
    if (kept.length === indices.length) continue;
    if (kept.length) meshes[cls as keyof SilhouetteMeshes] = compact(mesh, kept);
    else delete meshes[cls as keyof SilhouetteMeshes];
  }
  return out;
}

/** The mesh with these triangles only and without the vertices that nobody needs any more. */
function compact(m: MeshData, faces: readonly number[]): MeshData {
  const place = new Map<number, number>(), old: number[] = [];
  const indices = Uint32Array.from(faces, (v) => {
    let to = place.get(v);
    if (to === undefined) {
      place.set(v, (to = old.length));
      old.push(v);
    }
    return to;
  });
  const take = <T extends Float32Array | Uint8Array>(a: T, size: number, to: T): T => {
    old.forEach((v, i) => { for (let k = 0; k < size; k++) to[i * size + k] = a[v * size + k]!; });
    return to;
  };
  const n = old.length;
  return {
    positions: take(m.positions, 3, new Float32Array(n * 3)), normals: take(m.normals, 3, new Float32Array(n * 3)), uvs: take(m.uvs, 2, new Float32Array(n * 2)),
    colors: take(m.colors, 4, new Uint8Array(n * 4)), materials: take(m.materials, 1, new Float32Array(n)), indices,
  };
}

/**
 * Finds the slender bodies of a mesh: minarets, masts, tower legs. Only what stands up. Result: for every vertex the way from the middle line of its body
 * (x, y, z) and the half width of the body, in parts of `THIN_SPAN` metres; zeros for everything that is not slender. `out` gets the middle lines.
 */
export function slender(mesh: MeshData, out?: number[]): Int16Array | null {
  const { positions: p, indices } = mesh, thin = new Int16Array(mesh.materials.length * 4), groups = new Map<number, number[]>();
  const body = bodies(p, indices);
  for (const v of new Set(indices)) (groups.get(body[v]!) ?? groups.set(body[v]!, []).get(body[v]!)!).push(v);
  let any = false;
  for (const list of groups.values()) {
    const axis = middleLine(p, list);
    if (!axis) continue;
    any = true;
    const { at, d, from, to, low, high } = axis, half = (low + high) / 2;
    for (const v of list) {
      const q = [0, 1, 2].map((k) => p[v * 3 + k]! - at[k]!), t = q[0]! * d[0] + q[1]! * d[1] + q[2]! * d[2];
      thin.set([...q.map((c, k) => pack(c - t * d[k]!)), pack(half)], v * 4);
    }
    if (out) piece(out, at.map((c, k) => c + d[k]! * from) as P, low, at.map((c, k) => c + d[k]! * to) as P, high, mesh, list[0]!);
  }
  return any ? thin : null;
}

const pack = (v: number): number => Math.round(Math.max(-1, Math.min(1, v / THIN_SPAN)) * 32767);

function middleLine(p: Float32Array, list: readonly number[]): { at: P; d: P; from: number; to: number; low: number; high: number } | null {
  if (list.length < 4) return null;
  const min: P = [Infinity, Infinity, Infinity], max: P = [-Infinity, -Infinity, -Infinity];
  for (const v of list) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k]!, p[v * 3 + k]!);
    max[k] = Math.max(max[k]!, p[v * 3 + k]!);
  }
  const at = min.map((m, k) => (m + max[k]!) / 2) as P, size = max.map((m, k) => m - min[k]!);
  if (Math.hypot(size[0]!, size[1]!, size[2]!) < SHORTEST) return null;
  // The long direction: a few steps of the power method on the spread of the corners.
  let d: P = [size[0]! + 0.01, size[1]! + 0.013, size[2]! + 0.007];
  for (let i = 0; i < 12; i++) {
    const e: P = [0, 0, 0];
    for (const v of list) {
      const q = [p[v * 3]! - at[0], p[v * 3 + 1]! - at[1], p[v * 3 + 2]! - at[2]], t = q[0]! * d[0] + q[1]! * d[1] + q[2]! * d[2];
      for (let k = 0; k < 3; k++) e[k] = e[k]! + q[k]! * t;
    }
    const l = Math.hypot(e[0], e[1], e[2]) || 1;
    d = [e[0] / l, e[1] / l, e[2] / l];
  }
  // Cornices and ridges lie on a wall or a roof, which stands behind them anyway.
  if (Math.abs(d[1]) < UPRIGHT) return null;
  let from = Infinity, to = -Infinity, widest = 0;
  const near: number[] = [], far: number[] = [];
  for (const v of list) {
    const q = [p[v * 3]! - at[0], p[v * 3 + 1]! - at[1], p[v * 3 + 2]! - at[2]], t = q[0]! * d[0] + q[1]! * d[1] + q[2]! * d[2];
    const off = Math.sqrt(Math.max(0, q[0]! ** 2 + q[1]! ** 2 + q[2]! ** 2 - t * t));
    from = Math.min(from, t);
    to = Math.max(to, t);
    widest = Math.max(widest, off);
    (t < 0 ? near : far).push(off);
  }
  if (widest > WIDEST || to - from < SHORTEST || to - from < widest * 2 * SLENDER) return null;
  // Corners stick out farther than faces, balconies farther than the shaft.
  const usual = (a: number[]): number => Math.max(0.02, (a.sort((x, y) => x - y)[a.length >> 1] ?? widest) * 0.8);
  return { at, d, from, to, low: usual(near), high: usual(far) };
}
