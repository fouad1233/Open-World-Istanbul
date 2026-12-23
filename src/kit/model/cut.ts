/** Cutting finished triangles with planes: the base of `clip`, `warp` and wheel arches. */
import type { Vec2, Vec3 } from '@contracts';
import type { MeshBuffer } from './buffers.ts';
import { contains, signedArea } from './geometry2d.ts';
import { cross, normalize } from './helpers.ts';

/** Half space n·p = d; the front is where n points. */
export interface Plane {
  n: Vec3;
  d: number;
}

/** Corners closer than this count as lying on the plane, in metres. */
const NEAR = 2e-5;

/**
 * Sorts triangles (triples of vertex numbers) by the side of a plane and cuts those that cross it. New corners are
 * added to `buf`; its own index list is not touched. Triangles in the plane go to the back.
 */
export function cut(buf: MeshBuffer, tris: ArrayLike<number>, { n, d }: Plane): { front: number[]; back: number[] } {
  const front: number[] = [], back: number[] = [];
  const made = new Map<number, number>();
  const p = (): Float32Array => buf.positions;
  const side = (i: number): number => {
    const q = p(), s = n[0] * q[i * 3]! + n[1] * q[i * 3 + 1]! + n[2] * q[i * 3 + 2]! - d;
    return Math.abs(s) < NEAR ? 0 : s;
  };
  /** Corner where the edge i-j meets the plane; neighbours ask for the same edge and get the same corner. */
  const between = (i: number, j: number, si: number, sj: number): number => {
    const key = Math.min(i, j) * 0x4000000 + Math.max(i, j);
    let id = made.get(key);
    if (id === undefined) made.set(key, (id = buf.between(i, j, si / (si - sj))));
    return id;
  };
  for (let t = 0; t < tris.length; t += 3) {
    let a = tris[t]!, b = tris[t + 1]!, c = tris[t + 2]!;
    let sa = side(a), sb = side(b), sc = side(c);
    if (sa <= 0 && sb <= 0 && sc <= 0) {
      back.push(a, b, c);
      continue;
    }
    if (sa >= 0 && sb >= 0 && sc >= 0) {
      front.push(a, b, c);
      continue;
    }
    // Turn the triangle until `a` is alone on its side, or on the plane with b and c on different sides.
    for (let k = 0; k < 2 && !(sa === 0 ? sb * sc < 0 : sa * sb <= 0 && sa * sc <= 0 && !(sb === 0 && sc === 0)); k++) {
      [a, b, c] = [b, c, a];
      [sa, sb, sc] = [sb, sc, sa];
    }
    if (sa === 0) {
      const m = between(b, c, sb, sc);
      (sb > 0 ? front : back).push(a, b, m);
      (sc > 0 ? front : back).push(a, m, c);
      continue;
    }
    const ab = sb === 0 ? b : between(a, b, sa, sb), ac = sc === 0 ? c : between(a, c, sa, sc);
    const [mine, other] = sa > 0 ? [front, back] : [back, front];
    mine.push(a, ab, ac);
    if (sb !== 0) other.push(ab, b, c);
    if (sc !== 0) other.push(ab, c, ac);
  }
  return { front, back };
}

/** Straight edges a-b that only one triangle of the list has, as pairs of positions: the rim of a surface. */
export function rim(meshes: ReadonlyArray<{ buf: MeshBuffer; tris: ArrayLike<number> }>, keep: (a: Vec3, b: Vec3) => boolean): Array<[Vec3, Vec3]> {
  const open = new Map<string, Array<[Vec3, Vec3]>>();
  const name = (q: Vec3): string => `${Math.round(q[0] * 5e3)},${Math.round(q[1] * 5e3)},${Math.round(q[2] * 5e3)}`;
  for (const { buf, tris } of meshes) {
    const q = buf.positions;
    const at = (i: number): Vec3 => [q[i * 3]!, q[i * 3 + 1]!, q[i * 3 + 2]!];
    for (let t = 0; t < tris.length; t += 3) {
      for (let k = 0; k < 3; k++) {
        const a = at(tris[t + k]!), b = at(tris[t + ((k + 1) % 3)]!);
        if (!keep(a, b)) continue;
        const ka = name(a), kb = name(b);
        if (ka === kb) continue;
        const twin = open.get(`${kb}|${ka}`);
        if (twin?.length) twin.pop();
        else {
          const list = open.get(`${ka}|${kb}`);
          if (list) list.push([a, b]);
          else open.set(`${ka}|${kb}`, [[a, b]]);
        }
      }
    }
  }
  return [...open.values()].flat();
}

/** Closed rings from loose edges that lie in the plane, as seen with the normal towards the eye. Open ends are dropped. */
export function rings(edges: ReadonlyArray<readonly [Vec3, Vec3]>, { n, d }: Plane): { outer: Array<{ ring: Vec2[]; holes: Vec2[][] }>; place: (q: Vec2) => Vec3; open: number } {
  const u = normalize(Math.abs(n[1]) > 0.9 ? cross([0, 0, 1], n) : cross([0, 1, 0], n)), v = cross(n, u);
  const flat = (q: Vec3): Vec2 => [q[0] * u[0] + q[1] * u[1] + q[2] * u[2], q[0] * v[0] + q[1] * v[1] + q[2] * v[2]];
  const name = (q: Vec3): string => `${Math.round(q[0] * 5e3)},${Math.round(q[1] * 5e3)},${Math.round(q[2] * 5e3)}`;
  const next = new Map<string, Array<{ to: string; at: Vec2 }>>();
  for (const [a, b] of edges) {
    const list = next.get(name(a)) ?? [];
    list.push({ to: name(b), at: flat(a) });
    next.set(name(a), list);
  }
  const found: Vec2[][] = [];
  let open = 0;
  for (const start of next.keys()) {
    while (next.get(start)?.length) {
      const ring: Vec2[] = [];
      let at = start;
      do {
        const step = next.get(at)?.pop();
        if (!step) break;
        ring.push(step.at);
        at = step.to;
      } while (at !== start);
      if (at === start && ring.length > 2) found.push(ring);
      else open++;
    }
  }
  const outer = found.filter((r) => signedArea(r) > 0).map((ring) => ({ ring, holes: [] as Vec2[][] })).sort((a, b) => signedArea(a.ring) - signedArea(b.ring));
  for (const hole of found.filter((r) => signedArea(r) < 0)) outer.find((o) => contains(o.ring, (hole[0]![0] + hole[1]![0]) / 2, (hole[0]![1] + hole[1]![1]) / 2))?.holes.push(hole);
  return { outer, open, place: (q) => [q[0] * u[0] + q[1] * v[0] + n[0] * d, q[0] * u[1] + q[1] * v[1] + n[1] * d, q[0] * u[2] + q[1] * v[2] + n[2] * d] };
}
