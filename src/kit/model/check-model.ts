/** Looks at a finished model the way a strict reviewer would. For the tests of content packs. */
import type { Lod, MeshData, ModelData, Vec3 } from '@contracts';
import { looseParts, type LoosePart } from './loose-parts.ts';
import { compose, identity, multiply, point, type Mat } from './matrix.ts';
import { Welder } from './soup.ts';

/** Triangles allowed at LOD 0, 1 and 2. */
const BUDGETS = { landmark: [120_000, 15_000, 1_500], vehicle: [25_000, 6_000, 1_000], prop: [6_000, 1_500, 300] } as const;

export interface ModelLimits {
  /** Sets the triangle budget; `landmark` when left out. */
  kind?: keyof typeof BUDGETS;
  lod?: Lod;
  /** Other triangle budget than that of the kind. */
  triangles?: number;
  /** Real width, height and length in metres; may differ by `tolerance` (0.15 = 15 %). */
  size?: Vec3;
  tolerance?: number;
  /** Parts that may hang in the air, touching nothing. Counted at LOD 0; further away thin supports are left out on purpose. */
  loose?: number;
  /** Share of triangles whose normals may look away from their face, 0.005 when absent. */
  against?: number;
  /** A gap up to this width still counts as touching. */
  gap?: number;
}

export interface ModelReport {
  triangles: number;
  size: Vec3;
  /** Draw calls: one per node or repeated part and render class. */
  draws: number;
  /** Share of triangles that look against their own normals, 0..1. */
  inverted: number;
  /** Share of triangles without area, needle-thin ones included. */
  degenerate: number;
  /** Parts connected neither to the ground nor to the main body, largest first. */
  loose: LoosePart[];
  /** Empty = good. */
  problems: string[];
}

export function checkModel(data: ModelData, limits: ModelLimits = {}): ModelReport {
  const { lod = 0, kind = 'landmark', tolerance = 0.15, loose: allowed = lod === 0 ? 0 : Infinity } = limits;
  const problems: string[] = [];
  const size: Vec3 = [0, 1, 2].map((k) => data.bounds.max[k]! - data.bounds.min[k]!) as [number, number, number];
  const budget = limits.triangles ?? BUDGETS[kind][lod];
  if (data.triangles === 0) problems.push('the model is empty');
  if (data.triangles > budget) problems.push(`${data.triangles} triangles, the budget of a ${kind} at LOD ${lod} is ${budget}`);
  if (limits.size) {
    limits.size.forEach((want, k) => {
      if (Math.abs(size[k]! - want) > want * tolerance) problems.push(`${['width', 'height', 'length'][k]} is ${size[k]!.toFixed(2)} m, expected about ${want} m`);
    });
  }

  const frames = new Map<string, Mat>();
  const pieces: Array<{ name: string; cls: string; mesh: MeshData; frames: Mat[] }> = [];
  let draws = 0;
  for (const n of data.nodes) {
    const m = multiply(n.parent === null ? identity() : frames.get(n.parent)!, compose(n.position, n.rotation, [1, 1, 1]));
    frames.set(n.name, m);
    for (const [cls, mesh] of Object.entries(n.meshes)) pieces.push({ name: n.name, cls, mesh, frames: [m] });
  }
  for (const { node, matrices: q } of data.instances) {
    const parent = frames.get(node.parent!)!, all: Mat[] = [];
    for (let i = 0; i < q.length; i += 16) all.push(multiply(parent, Float64Array.of(q[i]!, q[i + 1]!, q[i + 2]!, q[i + 4]!, q[i + 5]!, q[i + 6]!, q[i + 8]!, q[i + 9]!, q[i + 10]!, q[i + 12]!, q[i + 13]!, q[i + 14]!)));
    for (const [cls, mesh] of Object.entries(node.meshes)) pieces.push({ name: node.name, cls, mesh, frames: all });
  }

  let inverted = 0, degenerate = 0, judged = 0, total = 0;
  let finite = true;
  let worst: { count: number; where: string } | null = null;
  for (const { name, cls, mesh, frames: copies } of pieces) {
    draws++;
    for (const key of ['positions', 'normals', 'uvs'] as const) {
      const bad = mesh[key].findIndex((v) => !Number.isFinite(v));
      if (bad < 0) continue;
      finite = false;
      problems.push(`${key} of "${name}" (${cls}) hold ${mesh[key][bad]} at vertex ${Math.floor(bad / (key === 'uvs' ? 2 : 3))}`);
    }
    const s = judge(mesh);
    total += mesh.indices.length / 3;
    degenerate += s.degenerate;
    // Leaves are lit as one ball, against the direction of the single card.
    if (cls !== 'foliage') {
      judged += mesh.indices.length / 3;
      inverted += s.inverted;
      if (s.inverted && (!worst || s.inverted > worst.count)) worst = { count: s.inverted, where: `"${name}" near ${show(point(copies[0]!, ...s.firstInverted!))}` };
      for (const at of insideOut(mesh)) problems.push(`a closed body of "${name}" is inside out near ${show(point(copies[0]!, ...at))}`);
    }
  }
  const share = judged ? inverted / judged : 0, empty = total ? degenerate / total : 0;
  if (share > (limits.against ?? 0.005)) problems.push(`${(share * 100).toFixed(1)} % of the triangles look against their normals, most in ${worst!.where}`);
  if (empty > 0.05) problems.push(`${(empty * 100).toFixed(1)} % of the triangles have no area`);

  const loose = !finite || allowed === Infinity ? [] : looseParts(pieces.map(({ mesh, frames: copies }) => ({ mesh, copies })), data.bounds, limits.gap ?? 0.03);
  if (loose.length > allowed) {
    problems.push(`${loose.length} loose part${loose.length > 1 ? 's' : ''} in the air: ${loose.slice(0, 4).map((l) => `${l.triangles} triangles, ${l.size.map((v) => v.toFixed(2)).join(' x ')} m at ${show(l.at)}`).join('; ')}${loose.length > 4 ? '; ...' : ''}`);
  }
  return { triangles: data.triangles, size, draws, inverted: share, degenerate: empty, loose, problems };
}

const show = (q: Vec3): string => `(${q.map((v) => v.toFixed(2)).join(', ')})`;

function judge({ positions: p, normals: n, indices }: MeshData): { inverted: number; degenerate: number; firstInverted: Vec3 | null } {
  let inverted = 0, degenerate = 0;
  let firstInverted: Vec3 | null = null;
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]! * 3, b = indices[i + 1]! * 3, c = indices[i + 2]! * 3;
    const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const longest = Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz);
    // Slivers thinner than a ten-thousandth of their length have no direction worth judging.
    if (Math.hypot(x, y, z) <= longest * 1e-4) degenerate++;
    else if (x * (n[a]! + n[b]! + n[c]!) + y * (n[a + 1]! + n[b + 1]! + n[c + 1]!) + z * (n[a + 2]! + n[b + 2]! + n[c + 2]!) < 0) {
      inverted++;
      firstInverted ??= [p[a]!, p[a + 1]!, p[a + 2]!];
    }
  }
  return { inverted, degenerate, firstInverted };
}

/** Bodies thinner than this share of their size are two sheets back to back; which way they look is chance. */
const THIN = 2e-3;

/** One point of every closed body whose faces all look inwards. */
function insideOut({ positions: p, indices }: MeshData): Vec3[] {
  const welder = new Welder(), count = welder.run(p, p.length / 3, 2000), { ids } = welder;
  const parent = Int32Array.from({ length: count }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  // Every edge of a closed body is used once in each direction.
  const edges = new Map<number, number>();
  const triangles = indices.length / 3, thin = new Uint8Array(triangles);
  for (let t = 0; t < triangles; t++) {
    const q = [ids[indices[t * 3]!]!, ids[indices[t * 3 + 1]!]!, ids[indices[t * 3 + 2]!]!] as const;
    if (q[0] === q[1] || q[1] === q[2] || q[2] === q[0]) {
      thin[t] = 1;
      continue;
    }
    for (let k = 0; k < 3; k++) {
      const a = q[k]!, b = q[(k + 1) % 3]!, key = Math.min(a, b) * count + Math.max(a, b);
      edges.set(key, (edges.get(key) ?? 0) + (a < b ? 1 : -1));
      parent[find(a)] = find(b);
    }
  }
  const open = new Uint8Array(count), volume = new Float64Array(count), area = new Float64Array(count), first = new Int32Array(count).fill(-1);
  for (const [key, n] of edges) if (n) open[find(Math.floor(key / count))] = 1;
  for (let t = 0; t < triangles; t++) {
    if (thin[t]) continue;
    const a = indices[t * 3]! * 3, b = indices[t * 3 + 1]! * 3, c = indices[t * 3 + 2]! * 3, body = find(ids[a / 3]!);
    if (first[body]! < 0) first[body] = a;
    const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
    area[body]! += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    volume[body]! += p[a]! * (p[b + 1]! * p[c + 2]! - p[b + 2]! * p[c + 1]!) - p[a + 1]! * (p[b]! * p[c + 2]! - p[b + 2]! * p[c]!) + p[a + 2]! * (p[b]! * p[c + 1]! - p[b + 1]! * p[c]!);
  }
  const out: Vec3[] = [];
  for (let i = 0; i < count; i++) if (first[i]! >= 0 && !open[i] && volume[i]! / 6 < -THIN * area[i]! ** 1.5) out.push([p[first[i]!]!, p[first[i]! + 1]!, p[first[i]! + 2]!]);
  return out;
}
