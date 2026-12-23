/** Finds parts of a model that touch nothing: a balcony beside its wall, a finial above its dome. */
import type { MeshData, ModelData, Vec3 } from '@contracts';
import type { Mat } from './matrix.ts';

export interface LoosePart {
  triangles: number;
  at: Vec3;
  size: Vec3;
}

const MAX_CELLS = 6_000_000;

/**
 * Fills a grid with the surfaces; triangles in the same or in neighbouring cells belong together. What is
 * connected to the ground or to the largest part is held, the rest is loose. Cells are at least `gap` wide.
 */
export function looseParts(pieces: ReadonlyArray<{ mesh: MeshData; copies: readonly Mat[] }>, { min, max }: ModelData['bounds'], gap: number): LoosePart[] {
  const span = [0, 1, 2].map((k) => max[k]! - min[k]!) as [number, number, number];
  let cell = gap;
  const cells = (c: number): number => (span[0] / c + 3) * (span[1] / c + 3) * (span[2] / c + 3);
  while (cells(cell) > MAX_CELLS) cell *= 1.15;
  const nx = Math.ceil(span[0] / cell) + 3, ny = Math.ceil(span[1] / cell) + 3, nz = Math.ceil(span[2] / cell) + 3;
  const grid = new Int32Array(nx * ny * nz).fill(-1);

  let total = 0;
  for (const { mesh, copies } of pieces) total += (mesh.indices.length / 3) * copies.length;
  if (total === 0) return [];
  const parent = Int32Array.from({ length: total }, (_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  const boxes = new Float32Array(total * 6);
  const step = cell * 0.7;
  let id = 0;
  for (const { mesh, copies } of pieces) for (const m of copies) {
    const q = moved(mesh.positions, m), { indices } = mesh;
    for (let i = 0; i < indices.length; i += 3, id++) {
      const corners = [indices[i]! * 3, indices[i + 1]! * 3, indices[i + 2]! * 3] as const;
      for (let k = 0; k < 3; k++) {
        const [a, b, c] = [q[corners[0] + k]!, q[corners[1] + k]!, q[corners[2] + k]!];
        boxes[id * 6 + k] = Math.min(a, b, c);
        boxes[id * 6 + 3 + k] = Math.max(a, b, c);
      }
      // Points in rows from the tip to the shortest side: no denser than needed on slivers.
      const len = (a: number, b: number): number => Math.hypot(q[a]! - q[b]!, q[a + 1]! - q[b + 1]!, q[a + 2]! - q[b + 2]!);
      const sides = [len(corners[1], corners[2]), len(corners[2], corners[0]), len(corners[0], corners[1])] as const;
      const s = sides[0] <= sides[1] && sides[0] <= sides[2] ? 0 : sides[1] <= sides[2] ? 1 : 2;
      const T = corners[s]!, A = corners[(s + 1) % 3]!, B = corners[(s + 2) % 3]!;
      const rows = Math.max(1, Math.ceil(Math.max(sides[(s + 1) % 3]!, sides[(s + 2) % 3]!) / step));
      for (let r = 0; r <= rows; r++) {
        const t = r / rows, columns = Math.max(1, Math.ceil((sides[s]! * t) / step));
        for (let c = 0; c <= columns; c++) {
          const v = (t * c) / columns, u = t - v, w = 1 - t;
          const x = Math.floor((q[T]! * w + q[A]! * u + q[B]! * v - min[0]) / cell) + 1;
          const y = Math.floor((q[T + 1]! * w + q[A + 1]! * u + q[B + 1]! * v - min[1]) / cell) + 1;
          const z = Math.floor((q[T + 2]! * w + q[A + 2]! * u + q[B + 2]! * v - min[2]) / cell) + 1;
          const o = (y * nz + z) * nx + x, there = grid[o]!;
          if (there < 0) grid[o] = id;
          else if (there !== id) parent[find(id)] = find(there);
        }
      }
    }
  }
  // Half of the 26 neighbours; the other half looks back.
  const around: number[] = [];
  for (let y = 0; y <= 1; y++) for (let z = -1; z <= 1; z++) for (let x = -1; x <= 1; x++) if (y > 0 || z > 0 || (z === 0 && x > 0)) around.push((y * nz + z) * nx + x);
  for (let o = 0; o < grid.length; o++) {
    const here = grid[o]!;
    if (here < 0) continue;
    for (const d of around) {
      const there = grid[o + d]!;
      if (there >= 0 && there !== here) parent[find(here)] = find(there);
    }
  }

  const parts = new Map<number, { triangles: number; low: number[]; high: number[] }>();
  for (let i = 0; i < total; i++) {
    const root = find(i);
    let part = parts.get(root);
    if (!part) parts.set(root, (part = { triangles: 0, low: [Infinity, Infinity, Infinity], high: [-Infinity, -Infinity, -Infinity] }));
    part.triangles++;
    for (let k = 0; k < 3; k++) {
      part.low[k] = Math.min(part.low[k]!, boxes[i * 6 + k]!);
      part.high[k] = Math.max(part.high[k]!, boxes[i * 6 + 3 + k]!);
    }
  }
  const volume = (p: { low: number[]; high: number[] }): number => (p.high[0]! - p.low[0]! + cell) * (p.high[1]! - p.low[1]! + cell) * (p.high[2]! - p.low[2]! + cell);
  // Cellars and keels go deeper than the street, so y = 0 is ground as well.
  const ground = Math.max(min[1], 0);
  const main = [...parts.values()].reduce((a, b) => (volume(b) > volume(a) ? b : a));
  return [...parts.values()]
    .filter((p) => p !== main && p.low[1]! > ground + cell)
    .sort((a, b) => volume(b) - volume(a))
    .map((p) => ({ triangles: p.triangles, at: [0, 1, 2].map((k) => (p.low[k]! + p.high[k]!) / 2) as [number, number, number], size: [0, 1, 2].map((k) => p.high[k]! - p.low[k]!) as [number, number, number] }));
}

function moved(p: Float32Array, m: Mat): Float32Array {
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i]!, y = p[i + 1]!, z = p[i + 2]!;
    out[i] = m[0]! * x + m[3]! * y + m[6]! * z + m[9]!;
    out[i + 1] = m[1]! * x + m[4]! * y + m[7]! * z + m[10]!;
    out[i + 2] = m[2]! * x + m[5]! * y + m[8]! * z + m[11]!;
  }
  return out;
}
