import type { MeshData, ModelData, ModelInstances, ModelNode, RenderClass } from '@contracts';
import { compose, determinant, identity, multiply, normalMatrix, type Mat } from '@kit/model/matrix.ts';

/** Repeated parts (`b.instances`) with more triangles than this in all stay instanced: copying them would waste memory. */
const COPY_LIMIT = 30000;

export interface MergedMesh {
  data: MeshData;
  /** Node number of every vertex; null when nothing moves. */
  bones: Uint8Array | null;
}

export interface MergedModel {
  /** One mesh per render class = one draw call each. */
  meshes: Map<RenderClass, MergedMesh>;
  /** Big repeated parts, drawn with their own instanced call. */
  repeats: ModelInstances[];
}

interface Piece {
  mesh: MeshData;
  /** null = copy the vertices as they are. */
  matrix: Mat | null;
  bone: number;
}

const triangles = (node: ModelNode): number => Object.values(node.meshes).reduce((n, m) => n + m.indices.length / 3, 0);

/** 4x4 column-major to 3x4. */
export function affine(m: ArrayLike<number>, at = 0): Mat {
  return Float64Array.of(m[at]!, m[at + 1]!, m[at + 2]!, m[at + 4]!, m[at + 5]!, m[at + 6]!, m[at + 8]!, m[at + 9]!, m[at + 10]!, m[at + 12]!, m[at + 13]!, m[at + 14]!);
}

/** Rest position of every node in the frame of the model. Parents come before their children in the list. */
export function restMatrices(nodes: readonly ModelNode[]): Map<string, Mat> {
  const out = new Map<string, Mat>();
  for (const n of nodes) {
    const local = compose(n.position, n.rotation, [1, 1, 1]), parent = n.parent === null ? undefined : out.get(n.parent);
    out.set(n.name, parent ? multiply(parent, local) : local);
  }
  return out;
}

/**
 * Joins all nodes of a model into one mesh per render class. A car with four wheels, five doors and three
 * classes would be 20 draw calls; merged it is three. With `moving` every vertex remembers its node, so the
 * vertex shader can still turn the wheels; without it the parts are frozen in their rest position.
 */
export function mergeModel(data: ModelData, moving: boolean): MergedModel {
  const pieces = new Map<RenderClass, Piece[]>();
  const add = (cls: RenderClass, piece: Piece): void => {
    const list = pieces.get(cls);
    if (list) list.push(piece);
    else pieces.set(cls, [piece]);
  };
  const eachMesh = (node: ModelNode, fn: (cls: RenderClass, mesh: MeshData) => void): void => {
    for (const [cls, mesh] of Object.entries(node.meshes) as Array<[RenderClass, MeshData]>) if (mesh.indices.length) fn(cls, mesh);
  };

  const rest = restMatrices(data.nodes), root = identity();
  const number = new Map(data.nodes.map((n, i) => [n.name, i]));
  if (moving && data.nodes.length > 255) throw new Error(`Model with ${data.nodes.length} nodes; at most 255 can move`);
  data.nodes.forEach((node, bone) => {
    const m = rest.get(node.name)!, matrix = moving || m.every((v, i) => v === root[i]) ? null : m;
    eachMesh(node, (cls, mesh) => add(cls, { mesh, matrix, bone }));
  });

  const repeats: ModelInstances[] = [];
  let copied = 0;
  for (const set of [...data.instances].sort((a, b) => triangles(a.node) * a.matrices.length - triangles(b.node) * b.matrices.length)) {
    const count = set.matrices.length / 16, parent = set.node.parent ?? 'root';
    copied += triangles(set.node) * count;
    if (copied > COPY_LIMIT) {
      repeats.push(set);
      continue;
    }
    for (let i = 0; i < count; i++) {
      const m = affine(set.matrices, i * 16);
      eachMesh(set.node, (cls, mesh) => add(cls, { mesh, matrix: moving ? m : multiply(rest.get(parent)!, m), bone: number.get(parent)! }));
    }
  }

  const meshes = new Map<RenderClass, MergedMesh>();
  for (const [cls, list] of pieces) meshes.set(cls, join(list, moving));
  return { meshes, repeats };
}

function join(pieces: readonly Piece[], moving: boolean): MergedMesh {
  if (pieces.length === 1 && !pieces[0]!.matrix && !moving) return { data: pieces[0]!.mesh, bones: null };
  let vertices = 0, corners = 0;
  for (const { mesh } of pieces) {
    vertices += mesh.positions.length / 3;
    corners += mesh.indices.length;
  }
  const out: MeshData = {
    positions: new Float32Array(vertices * 3), normals: new Float32Array(vertices * 3), uvs: new Float32Array(vertices * 2),
    colors: new Uint8Array(vertices * 4), materials: new Float32Array(vertices), indices: new Uint32Array(corners),
  };
  const bones = moving ? new Uint8Array(vertices) : null;
  let v = 0, c = 0;
  for (const { mesh, matrix, bone } of pieces) {
    const n = mesh.positions.length / 3;
    out.uvs.set(mesh.uvs, v * 2);
    out.colors.set(mesh.colors, v * 4);
    out.materials.set(mesh.materials, v);
    bones?.fill(bone, v, v + n);
    if (matrix) {
      transform(mesh.positions, matrix, out.positions, v * 3, false);
      transform(mesh.normals, normalMatrix(matrix), out.normals, v * 3, true);
    } else {
      out.positions.set(mesh.positions, v * 3);
      out.normals.set(mesh.normals, v * 3);
    }
    // A mirrored copy turns its triangles inside out.
    const mirrored = matrix !== null && determinant(matrix) < 0, ix = mesh.indices;
    for (let i = 0; i < ix.length; i += 3) {
      out.indices[c + i] = ix[i]! + v;
      out.indices[c + i + 1] = ix[i + (mirrored ? 2 : 1)]! + v;
      out.indices[c + i + 2] = ix[i + (mirrored ? 1 : 2)]! + v;
    }
    v += n;
    c += ix.length;
  }
  return { data: out, bones };
}

/** 3x4 matrix on points, or 3x3 on directions that come out with length 1. */
function transform(from: Float32Array, m: Float64Array, to: Float32Array, at: number, direction: boolean): void {
  const [tx, ty, tz] = direction ? [0, 0, 0] : [m[9]!, m[10]!, m[11]!];
  for (let i = 0; i < from.length; i += 3) {
    const x = from[i]!, y = from[i + 1]!, z = from[i + 2]!;
    const px = m[0]! * x + m[3]! * y + m[6]! * z + tx, py = m[1]! * x + m[4]! * y + m[7]! * z + ty, pz = m[2]! * x + m[5]! * y + m[8]! * z + tz;
    const k = direction ? 1 / (Math.hypot(px, py, pz) || 1) : 1;
    to[at + i] = px * k;
    to[at + i + 1] = py * k;
    to[at + i + 2] = pz * k;
  }
}
