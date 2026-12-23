import type { MeshData, ModelData, ModelNode, RenderClass } from '@contracts';
import { compose, determinant, identity, multiply, normalMatrix, type Mat } from '@kit/model/matrix.ts';

interface Piece {
  mesh: MeshData;
  matrix: Mat | null;
}

const triangles = (node: ModelNode): number => Object.values(node.meshes).reduce((n, m) => n + m.indices.length / 3, 0);

/**
 * Freezes all nodes in their rest position and copies repeated parts into the same mesh, so a landmark is one mesh per
 * render class. Repeated parts beyond `copyLimit` triangles in all stay instanced. Runs in the worker: the models module
 * would do the same on the main thread, but then a mosque costs a frame.
 */
export function flatten(data: ModelData, copyLimit = Infinity): ModelData {
  if (data.nodes.length === 1 && !data.instances.length) return data;
  const rest = new Map<string, Mat>();
  for (const n of data.nodes) {
    const own = compose(n.position, n.rotation, [1, 1, 1]);
    rest.set(n.name, n.parent === null ? own : multiply(rest.get(n.parent)!, own));
  }
  const pieces = new Map<RenderClass, Piece[]>();
  const add = (node: ModelNode, matrix: Mat | null): void => {
    for (const [cls, mesh] of Object.entries(node.meshes) as Array<[RenderClass, MeshData]>) pieces.set(cls, [...(pieces.get(cls) ?? []), { mesh, matrix }]);
  };
  for (const n of data.nodes) add(n, n.parent === null ? null : rest.get(n.name)!);

  const instances: ModelData['instances'] = [];
  let copied = 0;
  for (const set of [...data.instances].sort((a, b) => triangles(a.node) * a.matrices.length - triangles(b.node) * b.matrices.length)) {
    const base = rest.get(set.node.parent ?? 'root') ?? identity(), m = set.matrices, placed = new Float32Array(m.length);
    copied += (triangles(set.node) * m.length) / 16;
    for (let i = 0; i < m.length; i += 16) {
      const at = multiply(base, Float64Array.of(m[i]!, m[i + 1]!, m[i + 2]!, m[i + 4]!, m[i + 5]!, m[i + 6]!, m[i + 8]!, m[i + 9]!, m[i + 10]!, m[i + 12]!, m[i + 13]!, m[i + 14]!));
      if (copied <= copyLimit) add(set.node, at);
      else placed.set([at[0]!, at[1]!, at[2]!, 0, at[3]!, at[4]!, at[5]!, 0, at[6]!, at[7]!, at[8]!, 0, at[9]!, at[10]!, at[11]!, 1], i);
    }
    if (copied > copyLimit) instances.push({ node: { ...set.node, parent: 'root' }, matrices: placed });
  }
  const meshes = Object.fromEntries([...pieces].map(([cls, list]) => [cls, join(list)]));
  return { ...data, nodes: [{ name: 'root', parent: null, position: [0, 0, 0], rotation: [0, 0, 0], meshes }], instances };
}

function join(pieces: readonly Piece[]): MeshData {
  if (pieces.length === 1 && !pieces[0]!.matrix) return pieces[0]!.mesh;
  let vertices = 0, corners = 0;
  for (const { mesh } of pieces) {
    vertices += mesh.positions.length / 3;
    corners += mesh.indices.length;
  }
  const out: MeshData = {
    positions: new Float32Array(vertices * 3), normals: new Float32Array(vertices * 3), uvs: new Float32Array(vertices * 2),
    colors: new Uint8Array(vertices * 4), materials: new Float32Array(vertices), indices: new Uint32Array(corners),
  };
  let v = 0, c = 0;
  for (const { mesh, matrix } of pieces) {
    out.uvs.set(mesh.uvs, v * 2);
    out.colors.set(mesh.colors, v * 4);
    out.materials.set(mesh.materials, v);
    if (matrix) {
      move(mesh.positions, matrix, matrix[9]!, matrix[10]!, matrix[11]!, out.positions, v * 3);
      move(mesh.normals, normalMatrix(matrix), 0, 0, 0, out.normals, v * 3);
      normalize(out.normals, v * 3, mesh.normals.length);
    } else {
      out.positions.set(mesh.positions, v * 3);
      out.normals.set(mesh.normals, v * 3);
    }
    // A mirrored copy turns its triangles inside out.
    const flip = matrix !== null && determinant(matrix) < 0 ? 1 : 0, ix = mesh.indices;
    for (let i = 0; i < ix.length; i += 3) {
      out.indices[c + i] = ix[i]! + v;
      out.indices[c + i + 1] = ix[i + 1 + flip]! + v;
      out.indices[c + i + 2] = ix[i + 2 - flip]! + v;
    }
    v += mesh.positions.length / 3;
    c += ix.length;
  }
  return out;
}

function move(from: Float32Array, m: Float64Array, tx: number, ty: number, tz: number, to: Float32Array, at: number): void {
  for (let i = 0; i < from.length; i += 3) {
    const x = from[i]!, y = from[i + 1]!, z = from[i + 2]!;
    to[at + i] = m[0]! * x + m[3]! * y + m[6]! * z + tx;
    to[at + i + 1] = m[1]! * x + m[4]! * y + m[7]! * z + ty;
    to[at + i + 2] = m[2]! * x + m[5]! * y + m[8]! * z + tz;
  }
}

function normalize(a: Float32Array, at: number, length: number): void {
  for (let i = at; i < at + length; i += 3) {
    const k = 1 / (Math.hypot(a[i]!, a[i + 1]!, a[i + 2]!) || 1);
    a[i]! *= k;
    a[i + 1]! *= k;
    a[i + 2]! *= k;
  }
}
