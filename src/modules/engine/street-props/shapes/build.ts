import type { ColliderShape, Lod, MeshData, ModelData, RenderClass, Vec3 } from '@contracts';
import type { PropShape } from '@contracts/ext/street-props.ts';
import { ModelBuilder } from '@kit/model/index.ts';
import { compose, multiply, normalMatrix, type Mat } from '@kit/model/matrix.ts';
import { kindOf } from './kinds.ts';

/** All detail levels of a prop. Null when the id is unknown. */
export function buildShape(kind: string): PropShape | null {
  const def = kindOf(kind);
  if (!def) return null;
  const [data, ...rest] = ([0, 1, 2] as Lod[]).map((lod) => {
    const b = new ModelBuilder({ lod, seed: kind });
    def.build(b);
    return b.finish();
  });
  const { signs, lights, colliders, bounds } = data!;
  return {
    kind, signs, lights, colliders, spots: def.spots ?? [], min: bounds.min, max: bounds.max,
    breaksAt: def.breaksAt ?? Infinity, mass: def.mass ?? 30, lods: [data!, ...rest].map(joinNodes),
  };
}

export interface Foot { x0: number; x1: number; z0: number; z1: number; height: number }

const feet = new Map<string, Foot | null>();

/** Ground that a prop takes, in its own frame. What only hangs in the air (arms of lamps, awnings) does not count. */
export function footOf(kind: string): Foot | null {
  let foot = feet.get(kind);
  if (foot !== undefined) return foot;
  const def = kindOf(kind);
  if (!def) foot = null;
  else {
    const b = new ModelBuilder({ lod: 1, seed: kind });
    def.build(b);
    const { colliders, bounds } = b.finish(), low = colliders.map(extent).filter((e): e is Foot => e !== null && e.height > 0);
    const all = low.length ? low : [{ x0: bounds.min[0], x1: bounds.max[0], z0: bounds.min[2], z1: bounds.max[2], height: bounds.max[1] }];
    foot = { x0: Math.min(...all.map((f) => f.x0)), x1: Math.max(...all.map((f) => f.x1)), z0: Math.min(...all.map((f) => f.z0)), z1: Math.max(...all.map((f) => f.z1)), height: bounds.max[1] };
  }
  feet.set(kind, foot);
  return foot;
}

function extent(c: ColliderShape): Foot | null {
  if (!('center' in c)) return null;
  const [x, y, z] = c.center, turn = 'rotation' in c ? c.rotation?.[1] ?? 0 : 0;
  let hx: number, hz: number, hy: number;
  if (c.shape === 'box') {
    const [a, , d] = c.halfExtents, cos = Math.abs(Math.cos(turn)), sin = Math.abs(Math.sin(turn));
    [hx, hy, hz] = [a * cos + d * sin, c.halfExtents[1], a * sin + d * cos];
  } else [hx, hy, hz] = [c.radius, 'halfHeight' in c ? c.halfHeight : c.radius, c.radius];
  // Roofs and beams overhead leave the ground free.
  return { x0: x - hx, x1: x + hx, z0: z - hz, z1: z + hz, height: y - hy < 1.9 ? y + hy : 0 };
}

/** One mesh per render class; nothing in a street prop moves by itself. */
function joinNodes(data: ModelData): Partial<Record<RenderClass, MeshData>> {
  const rest = new Map<string, Mat>(), parts = new Map<RenderClass, Array<{ mesh: MeshData; m: Mat | null }>>();
  const add = (meshes: Partial<Record<RenderClass, MeshData>>, m: Mat | null): void => {
    for (const [cls, mesh] of Object.entries(meshes) as Array<[RenderClass, MeshData]>) parts.set(cls, [...(parts.get(cls) ?? []), { mesh, m }]);
  };
  const isRest = (p: Vec3, r: Vec3): boolean => [...p, ...r].every((v) => v === 0);
  for (const n of data.nodes) {
    const own = compose(n.position, n.rotation, [1, 1, 1]), parent = n.parent === null ? undefined : rest.get(n.parent), m = parent ? multiply(parent, own) : own;
    rest.set(n.name, m);
    add(n.meshes, n.parent === null && isRest(n.position, n.rotation) ? null : m);
  }
  for (const { node, matrices: k } of data.instances) for (let i = 0; i < k.length; i += 16) {
    const own = Float64Array.of(k[i]!, k[i + 1]!, k[i + 2]!, k[i + 4]!, k[i + 5]!, k[i + 6]!, k[i + 8]!, k[i + 9]!, k[i + 10]!, k[i + 12]!, k[i + 13]!, k[i + 14]!);
    add(node.meshes, multiply(rest.get(node.parent ?? 'root')!, own));
  }
  return Object.fromEntries([...parts].map(([cls, list]) => [cls, list.length === 1 && !list[0]!.m ? list[0]!.mesh : join(list)]));
}

function join(list: ReadonlyArray<{ mesh: MeshData; m: Mat | null }>): MeshData {
  const n = list.reduce((s, { mesh }) => s + mesh.positions.length / 3, 0), count = list.reduce((s, { mesh }) => s + mesh.indices.length, 0);
  const out: MeshData = { positions: new Float32Array(n * 3), normals: new Float32Array(n * 3), uvs: new Float32Array(n * 2), colors: new Uint8Array(n * 4), materials: new Float32Array(n), indices: new Uint32Array(count) };
  let v = 0, i = 0;
  for (const { mesh, m } of list) {
    out.positions.set(mesh.positions, v * 3);
    out.normals.set(mesh.normals, v * 3);
    out.uvs.set(mesh.uvs, v * 2);
    out.colors.set(mesh.colors, v * 4);
    out.materials.set(mesh.materials, v);
    for (let k = 0; k < mesh.indices.length; k++) out.indices[i + k] = mesh.indices[k]! + v;
    if (m) {
      const nm = normalMatrix(m), P = out.positions, N = out.normals;
      for (let a = v * 3; a < v * 3 + mesh.positions.length; a += 3) {
        const [x, y, z] = [P[a]!, P[a + 1]!, P[a + 2]!], [p, q, r] = [N[a]!, N[a + 1]!, N[a + 2]!];
        for (let k = 0; k < 3; k++) {
          P[a + k] = m[k]! * x + m[3 + k]! * y + m[6 + k]! * z + m[9 + k]!;
          N[a + k] = nm[k]! * p + nm[3 + k]! * q + nm[6 + k]! * r;
        }
      }
    }
    v += mesh.positions.length / 3;
    i += mesh.indices.length;
  }
  return out;
}
