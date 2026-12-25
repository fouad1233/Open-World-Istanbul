/** From the drawing of a vehicle to what the game needs: lamps that can be switched, glass that can break, far levels in one piece. */
import type { Lod, MeshData, ModelData, ModelNode, RenderClass, Vec3, VehicleDef } from '@contracts';
import type { LampKind, LampSpot, VehicleModel } from '@contracts/ext/vehicles.ts';
import { buildModel, material } from '@kit';
import { compose, determinant, identity, multiply, normalMatrix, point, type Mat } from '@kit/model/matrix.ts';
import { seatRooms } from './seat-room.ts';

/** Number of a kind = its place in this list; also the channel in the shader. */
export const LAMP_KINDS: readonly LampKind[] = ['head', 'tail', 'left', 'right', 'reverse', 'siren-a', 'siren-b'];

/** Node that holds the pane of a door or lid: hide it and the window is broken. */
export const glassOf = (node: string): string => `${node}/glass`;

/** The fixed panes of the body are four nodes, or one blow would take every window of a bus. */
export const PANES = ['glass.front', 'glass.rear', 'glass.left', 'glass.right'] as const;
export type Pane = (typeof PANES)[number];

/** The side a pane looks to, from its normal. */
const paneAt = (x: number, z: number): Pane => (Math.abs(z) > Math.abs(x) * 0.8 ? (z < 0 ? 'glass.front' : 'glass.rear') : x < 0 ? 'glass.left' : 'glass.right');

export function buildVehicle(def: VehicleDef, lod: Lod, livery?: string): VehicleModel {
  const data = buildModel((b) => def.build(b, { lod, seed: 1, ...(livery ? { livery } : {}) }), { lod, seed: def.id });
  const rest = restMatrices(data.nodes), rooms = lod === 0 ? seatRooms(def, data, rest) : undefined;
  const lamps = takeLamps(data, rest, { siren: def.sound?.siren !== undefined, reverse: 'gears' in def.physics });
  if (lod === 0) splitGlass(data);
  else flatten(data, rest);
  return { data, ...lamps, ...(rooms ? { rooms } : {}) };
}

/** Rest position of every node in the frame of the model; parents come first in the list. */
export function restMatrices(nodes: readonly ModelNode[]): Map<string, Mat> {
  const out = new Map<string, Mat>();
  for (const n of nodes) {
    const own = compose(n.position, n.rotation, [1, 1, 1]), parent = n.parent === null ? undefined : out.get(n.parent);
    out.set(n.name, parent ? multiply(parent, own) : own);
  }
  return out;
}

/** White lamps behind the middle are for reversing; on boats and aircraft they are ordinary lamps. */
interface LampRules { siren: boolean; reverse: boolean }

const lampKind = (materialId: number, front: boolean, left: boolean, { siren, reverse }: LampRules): LampKind | null => {
  if (materialId === ID.head) return front || !reverse ? 'head' : 'reverse';
  if (materialId === ID.tail) return 'tail';
  if (materialId === ID.indicator) return left ? 'left' : 'right';
  if (siren && (materialId === ID.blue || materialId === ID.red)) return left ? 'siren-a' : 'siren-b';
  return null;
};
const ID = { head: material('headlight').index, tail: material('taillight').index, indicator: material('indicator').index, blue: material('led-blue').index, red: material('led-red').index };

interface Heap { kind: LampKind; weight: number; at: [number, number, number]; min: [number, number, number]; max: [number, number, number] }

/** Moves all triangles that glow into one mesh of their own and notes where the lamps are. */
function takeLamps(data: ModelData, rest: ReadonlyMap<string, Mat>, rules: LampRules): Omit<VehicleModel, 'data'> {
  const out = { positions: [] as number[], normals: [] as number[], colors: [] as number[], materials: [] as number[], indices: [] as number[] };
  const heaps = new Map<string, Heap>(), lampParts: VehicleModel['lampParts'] = [];
  for (const node of data.nodes) {
    const mesh = node.meshes.solid;
    if (!mesh) continue;
    const m = rest.get(node.name)!, nm = normalMatrix(m), keep: number[] = [], moved = new Map<string, number>(), from = out.materials.length;
    const { indices: ix, positions: p, normals: n, colors: c, materials: ids } = mesh;
    for (let i = 0; i < ix.length; i += 3) {
      const id = ids[ix[i]!]!;
      if (id !== ID.head && id !== ID.tail && id !== ID.indicator && !(rules.siren && (id === ID.blue || id === ID.red))) {
        keep.push(ix[i]!, ix[i + 1]!, ix[i + 2]!);
        continue;
      }
      const corners = [0, 1, 2].map((k) => {
        const v = ix[i + k]! * 3;
        return point(m, p[v]!, p[v + 1]!, p[v + 2]!);
      }) as [Vec3, Vec3, Vec3];
      const mid = [0, 1, 2].map((a) => (corners[0][a]! + corners[1][a]! + corners[2][a]!) / 3) as unknown as [number, number, number];
      const kind = lampKind(id, mid[2] < 0, mid[0] < 0, rules)!, channel = LAMP_KINDS.indexOf(kind);
      for (let k = 0; k < 3; k++) {
        const v = ix[i + k]!, key = `${v}/${channel}`;
        let at = moved.get(key);
        if (at === undefined) {
          moved.set(key, (at = out.materials.length));
          out.positions.push(...corners[k]!);
          const [nx, ny, nz] = [n[v * 3]!, n[v * 3 + 1]!, n[v * 3 + 2]!];
          const [x, y, z] = [nm[0]! * nx + nm[3]! * ny + nm[6]! * nz, nm[1]! * nx + nm[4]! * ny + nm[7]! * nz, nm[2]! * nx + nm[5]! * ny + nm[8]! * nz], l = Math.hypot(x, y, z) || 1;
          out.normals.push(x / l, y / l, z / l);
          out.colors.push(c[v * 4]!, c[v * 4 + 1]!, c[v * 4 + 2]!, c[v * 4 + 3]!);
          out.materials.push(channel);
        }
        out.indices.push(at);
      }
      gather(heaps, kind, corners, mid);
    }
    if (keep.length === ix.length) continue;
    if (node.name !== 'root') lampParts.push({ node: node.name, from, to: out.materials.length });
    if (keep.length) node.meshes.solid = compact({ ...mesh, indices: Uint32Array.from(keep) });
    else delete node.meshes.solid;
  }
  const lamps = [...heaps.values()].map((h): LampSpot => ({
    kind: h.kind, position: h.at, facing: h.kind === 'head' || (h.at[2] < 0 && h.kind !== 'tail' && h.kind !== 'reverse') ? -1 : 1,
    size: Math.min(0.5, Math.max(0.08, Math.hypot(h.max[0] - h.min[0], h.max[1] - h.min[1]))),
  }));
  if (!out.indices.length) return { lampMesh: null, lamps, lampParts };
  return {
    lamps,
    lampParts,
    lampMesh: {
      positions: Float32Array.from(out.positions), normals: Float32Array.from(out.normals), uvs: new Float32Array((out.positions.length / 3) * 2),
      colors: Uint8Array.from(out.colors), materials: Float32Array.from(out.materials), indices: Uint32Array.from(out.indices),
    },
  };
}

/** One heap per lamp: same kind, same side, same end of the vehicle. */
function gather(heaps: Map<string, Heap>, kind: LampKind, [a, b, c]: [Vec3, Vec3, Vec3], mid: readonly number[]): void {
  const key = `${kind}${mid[0]! < -0.05 ? 'l' : mid[0]! > 0.05 ? 'r' : 'm'}${mid[2]! < 0 ? 'f' : 'b'}`;
  const [ux, uy, uz, vx, vy, vz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2], c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) + 1e-9;
  let h = heaps.get(key);
  if (!h) heaps.set(key, (h = { kind, weight: 0, at: [0, 0, 0], min: [Infinity, Infinity, Infinity], max: [-Infinity, -Infinity, -Infinity] }));
  h.weight += area;
  for (let i = 0; i < 3; i++) {
    h.at[i]! += ((mid[i]! - h.at[i]!) * area) / h.weight;
    h.min[i] = Math.min(h.min[i]!, a[i]!, b[i]!, c[i]!);
    h.max[i] = Math.max(h.max[i]!, a[i]!, b[i]!, c[i]!);
  }
}

/** Drops vertices no triangle uses. */
export function compact(mesh: MeshData): MeshData {
  const n = mesh.materials.length, place = new Int32Array(n).fill(-1), indices = new Uint32Array(mesh.indices.length);
  const used: number[] = [];
  mesh.indices.forEach((v, i) => {
    if (place[v]! < 0) place[v] = used.push(v) - 1;
    indices[i] = place[v]!;
  });
  if (used.length === n) return mesh;
  const pick = <T extends Float32Array | Uint8Array>(from: T, size: number, to: T): T => {
    used.forEach((v, i) => {
      for (let k = 0; k < size; k++) to[i * size + k] = from[v * size + k]!;
    });
    return to;
  };
  const m = used.length;
  return {
    positions: pick(mesh.positions, 3, new Float32Array(m * 3)), normals: pick(mesh.normals, 3, new Float32Array(m * 3)), uvs: pick(mesh.uvs, 2, new Float32Array(m * 2)),
    colors: pick(mesh.colors, 4, new Uint8Array(m * 4)), materials: pick(mesh.materials, 1, new Float32Array(m)), indices,
  };
}

function splitGlass(data: ModelData): void {
  for (const node of [...data.nodes]) {
    const { glass } = node.meshes;
    if (!glass) continue;
    delete node.meshes.glass;
    const hang = (name: string, mesh: MeshData): void => void data.nodes.push({ name, parent: node.name, position: [0, 0, 0], rotation: [0, 0, 0], meshes: { glass: mesh } });
    if (node.name !== 'root') {
      hang(glassOf(node.name), glass);
      continue;
    }
    const sides = new Map<Pane, number[]>(), { indices: ix, positions: p } = glass;
    for (let i = 0; i < ix.length; i += 3) {
      const [a, b, c] = [ix[i]! * 3, ix[i + 1]! * 3, ix[i + 2]! * 3], ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
      // Panes have an inner face as well: what counts is on which side of the middle it lies.
      const nx = Math.abs(uy * vz - uz * vy) * Math.sign(p[a]!), nz = Math.abs(ux * vy - uy * vx) * Math.sign(p[a + 2]!), pane = paneAt(nx, nz), list = sides.get(pane);
      if (list) list.push(ix[i]!, ix[i + 1]!, ix[i + 2]!);
      else sides.set(pane, [ix[i]!, ix[i + 1]!, ix[i + 2]!]);
    }
    for (const [pane, list] of sides) hang(pane, compact({ ...glass, indices: Uint32Array.from(list) }));
  }
}

/** All nodes and repeated parts in their rest position as one node with one mesh per class. */
function flatten(data: ModelData, rest: ReadonlyMap<string, Mat>): void {
  const pieces = new Map<RenderClass, Array<{ mesh: MeshData; m: Mat }>>();
  const add = (node: ModelNode, m: Mat): void => {
    for (const [cls, mesh] of Object.entries(node.meshes) as Array<[RenderClass, MeshData]>) {
      if (!mesh.indices.length) continue;
      if (!pieces.has(cls)) pieces.set(cls, []);
      pieces.get(cls)!.push({ mesh, m });
    }
  };
  for (const node of data.nodes) add(node, rest.get(node.name)!);
  for (const { node, matrices: a } of data.instances) {
    const base = rest.get(node.parent ?? 'root') ?? identity();
    for (let i = 0; i < a.length; i += 16) add(node, multiply(base, Float64Array.of(a[i]!, a[i + 1]!, a[i + 2]!, a[i + 4]!, a[i + 5]!, a[i + 6]!, a[i + 8]!, a[i + 9]!, a[i + 10]!, a[i + 12]!, a[i + 13]!, a[i + 14]!)));
  }
  const meshes: ModelNode['meshes'] = {};
  for (const [cls, list] of pieces) meshes[cls] = join(list);
  data.nodes = [{ name: 'root', parent: null, position: [0, 0, 0], rotation: [0, 0, 0], meshes }];
  data.instances = [];
}

function join(list: ReadonlyArray<{ mesh: MeshData; m: Mat }>): MeshData {
  let vertices = 0, corners = 0;
  for (const { mesh } of list) {
    vertices += mesh.materials.length;
    corners += mesh.indices.length;
  }
  const out: MeshData = {
    positions: new Float32Array(vertices * 3), normals: new Float32Array(vertices * 3), uvs: new Float32Array(vertices * 2),
    colors: new Uint8Array(vertices * 4), materials: new Float32Array(vertices), indices: new Uint32Array(corners),
  };
  let v = 0, c = 0;
  for (const { mesh, m } of list) {
    const n = mesh.materials.length, nm = normalMatrix(m), { positions: p, normals: q } = mesh, inside = determinant(m) < 0;
    out.uvs.set(mesh.uvs, v * 2);
    out.colors.set(mesh.colors, v * 4);
    out.materials.set(mesh.materials, v);
    for (let i = 0; i < n * 3; i += 3) {
      out.positions.set(point(m, p[i]!, p[i + 1]!, p[i + 2]!), v * 3 + i);
      const x = nm[0]! * q[i]! + nm[3]! * q[i + 1]! + nm[6]! * q[i + 2]!, y = nm[1]! * q[i]! + nm[4]! * q[i + 1]! + nm[7]! * q[i + 2]!, z = nm[2]! * q[i]! + nm[5]! * q[i + 1]! + nm[8]! * q[i + 2]!;
      const l = Math.hypot(x, y, z) || 1;
      out.normals[v * 3 + i] = x / l;
      out.normals[v * 3 + i + 1] = y / l;
      out.normals[v * 3 + i + 2] = z / l;
    }
    for (let i = 0; i < mesh.indices.length; i += 3) {
      out.indices[c + i] = mesh.indices[i]! + v;
      out.indices[c + i + 1] = mesh.indices[i + (inside ? 2 : 1)]! + v;
      out.indices[c + i + 2] = mesh.indices[i + (inside ? 1 : 2)]! + v;
    }
    v += n;
    c += mesh.indices.length;
  }
  return out;
}

/** Every array of the result, for moving it out of a worker. */
export function buffersOf(model: VehicleModel): ArrayBuffer[] {
  const out = new Set<ArrayBuffer>();
  const add = (mesh: MeshData): void => {
    for (const a of [mesh.positions, mesh.normals, mesh.uvs, mesh.colors, mesh.materials, mesh.indices]) out.add(a.buffer as ArrayBuffer);
  };
  for (const n of [...model.data.nodes, ...model.data.instances.map((i) => i.node)]) for (const m of Object.values(n.meshes)) add(m);
  for (const i of model.data.instances) out.add(i.matrices.buffer as ArrayBuffer);
  if (model.lampMesh) add(model.lampMesh);
  return [...out];
}
