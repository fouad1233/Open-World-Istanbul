/** Draws a part aside, changes its triangles, and puts it back: `warp` and `clip`. */
import type { ColliderShape, CutPlane, ModelAnchor, ModelLight, ModelSign, RenderClass, Vec3, WarpSpec } from '@contracts';
import { MeshBuffer, type NodeDraft } from './buffers.ts';
import { cut, rim, rings, type Plane } from './cut.ts';
import { ModelError } from './errors.ts';
import { triangulate } from './geometry2d.ts';
import { dot, moveCollider, normalize, rotate, yawOf } from './helpers.ts';
import { identity, multiply, normalMatrix, point, type Mat } from './matrix.ts';
import { TAU, type Pen } from './pen.ts';
import { elsewhere } from './structure.ts';

/** Triangles and meaning of a part in its own frame. */
export interface SubModel {
  meshes: Array<{ cls: RenderClass; buf: MeshBuffer; tris: ArrayLike<number> }>;
  colliders: ColliderShape[];
  lights: ModelLight[];
  anchors: ModelAnchor[];
  signs: ModelSign[];
}

/** Runs `fn` on an empty sheet. */
export function record(p: Pen, fn: () => void): SubModel {
  const part: NodeDraft = { name: p.node.name, parent: null, position: [0, 0, 0], rotation: [0, 0, 0], meshes: new Map() };
  const marks = [p.colliders.length, p.lights.length, p.anchors.length, p.signs.length] as const;
  const { capture, aside, triangles } = p, nodes = p.nodes.length;
  p.capture = null;
  p.aside = true;
  elsewhere(p, part, identity(), identity(), fn);
  p.capture = capture;
  p.aside = aside;
  p.triangles = triangles;
  if (p.nodes.length > nodes) throw new ModelError(`the moving part "${p.nodes[nodes]!.name}" cannot be bent or cut; call node() outside and this inside of it`);
  return {
    meshes: [...part.meshes].map(([cls, buf]) => ({ cls, buf, tris: buf.indices.subarray(0, buf.indexCount) })),
    colliders: p.colliders.splice(marks[0]), lights: p.lights.splice(marks[1]), anchors: p.anchors.splice(marks[2]), signs: p.signs.splice(marks[3]),
  };
}

/** Puts a part into the current frame. */
export function replay(p: Pen, sub: SubModel): void {
  for (const { cls, buf, tris } of sub.meshes) p.paste(cls, buf, tris);
  const root = multiply(p.toRoot, p.m);
  for (const c of sub.colliders) p.colliders.push(moveCollider(c, root));
  for (const l of sub.lights) p.lights.push({ ...l, position: point(root, ...l.position), direction: l.direction && rotate(root, l.direction) });
  for (const a of sub.anchors) p.anchors.push({ name: a.name, position: point(root, ...a.position), yaw: a.yaw + yawOf(root) });
  for (const g of sub.signs) p.signs.push({ ...g, corners: g.corners.map((c) => point(root, ...c)) as ModelSign['corners'] });
}

/* ------------------------------------------------------------ warp */

type Warp = (x: number, y: number, z: number) => Vec3;

export function warp(p: Pen, spec: WarpSpec | Warp, fn: () => void, step?: number): void {
  const sub = record(p, fn);
  const box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  for (const { buf } of sub.meshes) buf.expand(box, identity());
  if (!Number.isFinite(box[0]!)) {
    // Collision or anchors alone: they tell the height.
    box.fill(0);
    for (const c of sub.colliders) if ('center' in c) box[4] = Math.max(box[4]!, c.center[1] + (c.shape === 'box' ? c.halfExtents[1] : c.shape === 'cylinder' ? c.halfHeight : c.radius));
  }
  const map = typeof spec === 'function' ? spec : warpOf(spec, Math.max(1e-6, box[4]!));
  // Flat faces can only follow a curve when they are cut into strips first.
  const strips: [number, number, number] = [0, 0, 0];
  const level = p.lod === 0 ? 1 : p.lod === 1 ? 2 : 4;
  if (typeof spec === 'function') strips.fill((step ?? Math.max(box[3]! - box[0]!, box[4]! - box[1]!, box[5]! - box[2]!) / 12) * level);
  else {
    if (spec.bend) strips[0] = step ? step * level : (Math.abs(spec.bend) * TAU * level) / 48;
    if (spec.twist) strips[1] = step ? step * level : ((box[4]! - box[1]!) * level) / Math.ceil(Math.abs(spec.twist) / 0.15);
    if (spec.lean) strips[1] = Math.min(strips[1] || Infinity, step ? step * level : ((box[4]! - box[1]!) * level) / 10);
  }
  const divide = (buf: MeshBuffer, tris: ArrayLike<number>): ArrayLike<number> => {
    let list = tris;
    for (let k = 0; k < 3; k++) {
      if (!strips[k]) continue;
      const count = Math.ceil((box[k + 3]! - box[k]!) / strips[k]! - 1e-6);
      if (count > 2000) throw new ModelError(`step ${strips[k]} m cuts the part into ${count} strips; use a larger step`);
      for (let i = 1; i < count; i++) {
        const n: [number, number, number] = [0, 0, 0];
        n[k] = 1;
        const { front, back } = cut(buf, list, { n, d: box[k]! + ((box[k + 3]! - box[k]!) * i) / count });
        list = back.concat(front);
      }
    }
    return list;
  };
  for (const m of sub.meshes) {
    m.tris = divide(m.buf, m.tris);
    const { positions: q, normals: n } = m.buf;
    for (let i = 0; i < m.buf.vertexCount * 3; i += 3) {
      const local = tangent(map, q[i]!, q[i + 1]!, q[i + 2]!);
      const k = normalMatrix(local);
      const nx = n[i]!, ny = n[i + 1]!, nz = n[i + 2]!;
      const ax = k[0]! * nx + k[3]! * ny + k[6]! * nz, ay = k[1]! * nx + k[4]! * ny + k[7]! * nz, az = k[2]! * nx + k[5]! * ny + k[8]! * nz;
      const l = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
      const to = map(q[i]!, q[i + 1]!, q[i + 2]!);
      q[i] = to[0];
      q[i + 1] = to[1];
      q[i + 2] = to[2];
      n[i] = ax / l;
      n[i + 1] = ay / l;
      n[i + 2] = az / l;
    }
  }
  /** The warp near one point, as an ordinary frame. */
  const near = (c: Vec3): Mat => {
    const t = tangent(map, c[0], c[1], c[2]);
    const o = map(c[0], c[1], c[2]), moved = point(t, c[0], c[1], c[2]);
    for (let k = 0; k < 3; k++) t[9 + k] = o[k]! - moved[k]!;
    return t;
  };
  const colliders: ColliderShape[] = [];
  for (const c of sub.colliders) {
    if (c.shape === 'mesh') {
      const buf = meshOf(c.positions, c.indices), tris = divide(buf, buf.indices.subarray(0, buf.indexCount));
      const positions = new Float32Array(buf.vertexCount * 3);
      for (let i = 0; i < positions.length; i += 3) positions.set(map(buf.positions[i]!, buf.positions[i + 1]!, buf.positions[i + 2]!), i);
      colliders.push({ shape: 'mesh', positions, indices: Uint32Array.from(tris) });
    } else if (c.shape === 'hull') colliders.push({ shape: 'hull', points: Float32Array.from({ length: c.points.length }, (_, i) => map(c.points[i - (i % 3)]!, c.points[i - (i % 3) + 1]!, c.points[i - (i % 3) + 2]!)[i % 3]!) });
    else if (c.shape === 'box' && !c.rotation?.some((r) => Math.abs(r) > 1e-6) && strips[0]) {
      // A long box round a bend becomes a chain of short ones.
      const parts = Math.max(1, Math.ceil((c.halfExtents[0] * 2) / (strips[0] * 3)));
      const half = c.halfExtents[0] / parts;
      for (let i = 0; i < parts; i++) {
        const center: Vec3 = [c.center[0] - c.halfExtents[0] + half * (2 * i + 1), c.center[1], c.center[2]];
        colliders.push(moveCollider({ shape: 'box', center, halfExtents: [half, c.halfExtents[1], c.halfExtents[2]] }, near(center)));
      }
    } else if (c.shape !== 'heightfield') colliders.push(moveCollider(c, near(c.center)));
  }
  sub.colliders = colliders;
  sub.lights = sub.lights.map((l) => ({ ...l, position: map(...l.position), direction: l.direction && rotate(near(l.position), l.direction) }));
  sub.anchors = sub.anchors.map((a) => ({ ...a, position: map(...a.position), yaw: a.yaw + yawOf(near(a.position)) }));
  sub.signs = sub.signs.map((g) => ({ ...g, corners: g.corners.map((c) => map(...c)) as ModelSign['corners'] }));
  replay(p, sub);
}

function warpOf({ taper, twist = 0, lean, bend = 0 }: WarpSpec, height: number): Warp {
  const [tx, tz] = taper === undefined ? [1, 1] : typeof taper === 'number' ? [taper, taper] : taper;
  return (x, y, z) => {
    const t = y / height;
    let X = x * (1 + (tx - 1) * t), Z = z * (1 + (tz - 1) * t);
    if (twist) {
      const c = Math.cos(twist * t), s = Math.sin(twist * t);
      [X, Z] = [X * c + Z * s, Z * c - X * s];
    }
    if (bend) {
      const a = X / bend, r = bend - Z;
      [X, Z] = [r * Math.sin(a), bend - r * Math.cos(a)];
    }
    return lean ? [X + lean[0] * t * t, y, Z + lean[1] * t * t] : [X, y, Z];
  };
}

/** Directions in which the three axes run after the warp at one point; the shift is left at zero. */
function tangent(map: Warp, x: number, y: number, z: number): Mat {
  const e = 1e-3, m = new Float64Array(12);
  for (let k = 0; k < 3; k++) {
    const a = map(x + (k === 0 ? e : 0), y + (k === 1 ? e : 0), z + (k === 2 ? e : 0)), b = map(x - (k === 0 ? e : 0), y - (k === 1 ? e : 0), z - (k === 2 ? e : 0));
    for (let r = 0; r < 3; r++) m[k * 3 + r] = (a[r]! - b[r]!) / (2 * e);
  }
  return m;
}

function meshOf(positions: Float32Array, indices: Uint32Array): MeshBuffer {
  const buf = new MeshBuffer();
  for (let i = 0; i < positions.length; i += 3) buf.vertex(positions[i]!, positions[i + 1]!, positions[i + 2]!, 0, 1, 0, 0, 0, 0, 0);
  for (let i = 0; i < indices.length; i += 3) buf.triangle(indices[i]!, indices[i + 1]!, indices[i + 2]!);
  return buf;
}

/* ------------------------------------------------------------ clip */

export function clip(p: Pen, planes: readonly CutPlane[], fn: () => void, cap: boolean | string = false): void {
  const sub = record(p, fn);
  for (const { at, normal } of planes) {
    if (!(Math.hypot(...normal) > 1e-9)) throw new ModelError(`the normal [${normal.join(', ')}] has no direction`);
    const n = normalize(normal), plane: Plane = { n, d: dot(n, at) };
    const behind = (q: Vec3): boolean => dot(n, q) <= plane.d;
    for (const m of sub.meshes) m.tris = cut(m.buf, m.tris, plane).back;
    if (cap !== false) close(p, sub, plane, cap === true ? undefined : cap);
    sub.colliders = sub.colliders.flatMap((c): ColliderShape[] => {
      if (c.shape === 'mesh') {
        const buf = meshOf(c.positions, c.indices), tris = cut(buf, buf.indices.subarray(0, buf.indexCount), plane).back;
        return tris.length ? [{ shape: 'mesh', positions: buf.positions.slice(0, buf.vertexCount * 3), indices: Uint32Array.from(tris) }] : [];
      }
      return c.shape === 'hull' || c.shape === 'heightfield' || behind(c.center) ? [c] : [];
    });
    sub.lights = sub.lights.filter((l) => behind(l.position));
    sub.anchors = sub.anchors.filter((a) => behind(a.position));
    sub.signs = sub.signs.filter((g) => g.corners.every(behind));
  }
  replay(p, sub);
}

/** Lids over the cut faces of closed bodies. */
function close(p: Pen, sub: SubModel, plane: Plane, material?: string): void {
  const { n, d } = plane;
  const on = (q: Vec3): boolean => Math.abs(dot(n, q) - d) < 1e-4;
  for (const m of sub.meshes) {
    // Faces that already lie in the plane: those that look out close the body, those that look in belong to what was cut away.
    const kept: number[] = [];
    const q = m.buf.positions, at = (i: number): Vec3 => [q[i * 3]!, q[i * 3 + 1]!, q[i * 3 + 2]!];
    for (let t = 0; t < m.tris.length; t += 3) {
      const [a, b, c] = [m.tris[t]!, m.tris[t + 1]!, m.tris[t + 2]!];
      const [A, B, C] = [at(a), at(b), at(c)];
      if (on(A) && on(B) && on(C)) {
        const [ux, uy, uz, vx, vy, vz] = [B[0] - A[0], B[1] - A[1], B[2] - A[2], C[0] - A[0], C[1] - A[1], C[2] - A[2]];
        if ((uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] <= 0) continue;
      }
      kept.push(a, b, c);
    }
    m.tris = kept;
  }
  // The lid runs along the open edges in the other direction.
  const edges = rim(sub.meshes, (a, b) => on(a) && on(b)).map(([a, b]) => [b, a] as const);
  const { outer, open, place } = rings(edges, plane);
  if (open) p.doubt(`${open} open edges at the cut were left without a lid: the part is not a closed body there`);
  const lid = record(p, () => {
    if (material) p.setMaterial(material);
    for (const { ring, holes } of outer) {
      const tris = triangulate(ring, holes), ids = [ring, ...holes].flat().map((q) => p.vertex(...place(q), n[0], n[1], n[2], q[0], q[1]));
      for (let i = 0; i < tris.length; i += 3) p.triangle(ids[tris[i]!]!, ids[tris[i + 1]!]!, ids[tris[i + 2]!]!);
    }
  });
  sub.meshes.push(...lid.meshes);
}
