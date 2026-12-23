/** Bodies and things -> the integer textures of the crowd shader. Pure, runs in a worker. */
import type { MeshData, ModelData } from '@contracts';
import type { PackedBody, PackedShape } from '@contracts/ext/characters.ts';
import { MATERIALS } from '@kit/materials/table.ts';
import { OWN_COLOR } from '@kit/person/slots.ts';
import type { PersonArrays } from '@kit/person/types.ts';
import { PIECE, SPAN } from './format.ts';

const clamp = (x: number, a: number, b: number): number => (x < a ? a : x > b ? b : x);
const u16 = (x: number, span: number): number => Math.round(clamp((x / span + 1) / 2, 0, 1) * 65535);
const bytes = (a: number, b: number, c: number, d: number): number => (a | (b << 8) | (c << 16) | (d << 24)) >>> 0;

/** Unit vector -> two bytes on an unfolded octahedron. */
function octahedron(x: number, y: number, z: number): number {
  const n = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let a = x / n, b = z / n;
  if (y < 0) [a, b] = [(1 - Math.abs(b)) * (a < 0 ? -1 : 1), (1 - Math.abs(a)) * (b < 0 ? -1 : 1)];
  return Math.round((a + 1) * 127.5) | (Math.round((b + 1) * 127.5) << 8);
}

function place(out: Uint32Array, v: number, x: number, y: number, z: number, nx: number, ny: number, nz: number): void {
  out[v * 4] = (u16(x, SPAN) | (u16(y, SPAN) << 16)) >>> 0;
  out[v * 4 + 1] = (u16(z, SPAN) | (octahedron(nx, ny, nz) << 16)) >>> 0;
}

/** Triangles in pieces of 64; empty places repeat one corner and draw nothing. */
export function pieces(index: ArrayLike<number>): Uint32Array {
  const out = new Uint32Array(Math.max(1, Math.ceil(index.length / PIECE)) * PIECE).fill(index[index.length - 1] ?? 0);
  out.set(index);
  return out;
}

/** The two strongest bones are enough beyond a few metres. */
function twoBones(joint: Uint8Array, weight: Uint8Array): void {
  for (let i = 0; i < weight.length; i += 4) {
    let a = 0, b = 1;
    if (weight[i + 1]! > weight[i]!) [a, b] = [1, 0];
    for (const k of [2, 3]) if (weight[i + k]! > weight[i + a]!) [a, b] = [k, a]; else if (weight[i + k]! > weight[i + b]!) b = k;
    const ja = joint[i + a]!, jb = joint[i + b]!, wa = weight[i + a]!, wb = weight[i + b]!, first = Math.round((wa / (wa + wb || 1)) * 255);
    joint.set([ja, jb, 0, 0], i);
    weight.set([first, 255 - first, 0, 0], i);
  }
}

export function packBody(a: PersonArrays, lod: 0 | 1 | 2): PackedBody {
  const n = a.position.length / 3, vertices = new Uint32Array(n * 4), skin = new Uint32Array(n * 2);
  if (lod > 0) twoBones(a.joint, a.weight);
  for (let v = 0; v < n; v++) {
    const p = v * 3, q = v * 4;
    place(vertices, v, a.position[p]!, a.position[p + 1]!, a.position[p + 2]!, a.normal[q]! / 127, a.normal[q + 1]! / 127, a.normal[q + 2]! / 127);
    vertices[q + 2] = (u16(a.uv[v * 2]!, SPAN) | (u16(a.uv[v * 2 + 1]!, SPAN) << 16)) >>> 0;
    vertices[q + 3] = bytes(a.color[q]!, a.color[q + 1]!, a.color[q + 2]!, a.color[q + 3]!);
    skin[v * 2] = bytes(a.joint[q]!, a.joint[q + 1]!, a.joint[q + 2]!, a.joint[q + 3]!);
    skin[v * 2 + 1] = bytes(a.weight[q]!, a.weight[q + 1]!, a.weight[q + 2]!, a.weight[q + 3]!);
  }
  return { vertices, skin, corners: pieces(a.index), triangles: a.index.length / 3, joints: a.joints, inverseBind: a.inverseBind, height: a.height };
}

/** Column-major 4x4 of the parent, then place and Euler XYZ of the node. */
function nodeMatrix(data: ModelData, name: string): number[] {
  const node = data.nodes.find((n) => n.name === name)!, [x, y, z] = node.rotation, [a, b, c, d, e, f] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  const own = [c * e, a * f + b * e * d, b * f - a * e * d, 0, -c * f, a * e - b * f * d, b * e + a * f * d, 0, d, -b * c, a * c, 0, ...node.position, 1];
  if (!node.parent) return own;
  const p = nodeMatrix(data, node.parent), out = new Array<number>(16).fill(0);
  for (let i = 0; i < 4; i++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) out[i * 4 + r]! += p[k * 4 + r]! * own[i * 4 + k]!;
  return out;
}

/**
 * A thing in a fist: rigid, with colours of its own. `grip` = matrix number of the hand. `hangs`: a bag below an arm that hangs too,
 * so it is turned from the frame of a level forearm to the one of a hanging arm.
 */
export function packThing(data: ModelData, grip: number, hangs = false): PackedShape {
  const meshes = data.nodes.flatMap((n) => Object.values(n.meshes).map((mesh) => ({ mesh: mesh as MeshData, m: nodeMatrix(data, n.name) })));
  const total = meshes.reduce((n, { mesh }) => n + mesh.positions.length / 3, 0), vertices = new Uint32Array(total * 4), skin = new Uint32Array(total * 2), index: number[] = [];
  let base = 0;
  for (const { mesh, m } of meshes) {
    const n = mesh.positions.length / 3;
    for (let i = 0; i < n; i++) {
      const v = base + i, [x, y, z] = mesh.positions.subarray(i * 3, i * 3 + 3) as unknown as [number, number, number], [a, b, c] = mesh.normals.subarray(i * 3, i * 3 + 3) as unknown as [number, number, number];
      const at = (r: number): number => m[r]! * x + m[4 + r]! * y + m[8 + r]! * z + m[12 + r]!, to = (r: number): number => m[r]! * a + m[4 + r]! * b + m[8 + r]! * c;
      if (hangs) place(vertices, v, at(0), -at(2), at(1), to(0), -to(2), to(1));
      else place(vertices, v, at(0), at(1), at(2), to(0), to(1), to(2));
      const material = MATERIALS[Math.floor(mesh.materials[i]!)]!, shade = mesh.colors[i * 4 + 3]! / 255;
      vertices[v * 4 + 2] = bytes(mesh.colors[i * 4]!, mesh.colors[i * 4 + 1]!, mesh.colors[i * 4 + 2]!, Math.round(clamp(material.roughness, 0.05, 1) * 255));
      vertices[v * 4 + 3] = bytes(Math.round(204 * shade), Math.round(material.metalness * 255), 255, OWN_COLOR);
      skin[v * 2] = grip;
      skin[v * 2 + 1] = 255;
    }
    for (const i of mesh.indices) index.push(base + i);
    base += n;
  }
  return { vertices, skin, corners: pieces(index), triangles: index.length / 3 };
}
