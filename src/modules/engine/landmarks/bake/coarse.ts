import type { MeshData } from '@contracts';

/** Part of the whole model: a body of this size is about two pixels wide where the coarse shape takes over. */
const SMALLEST = 1 / 20;

/**
 * Coarse copy of a silhouette. Every connected body gets its own grid, so a minaret stays a thin tower while the prayer
 * hall becomes a few large faces; vertices of one grid cell fall together. Bodies smaller than a pixel at the distance where this shape is used disappear.
 */
export function coarsen(mesh: MeshData): MeshData {
  const { positions: p, normals, indices } = mesh, count = p.length / 3;
  const body = bodies(p, indices), boxes = new Map<number, number[]>();
  for (let v = 0; v < count; v++) {
    const box = boxes.get(body[v]!) ?? [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let k = 0; k < 3; k++) {
      box[k] = Math.min(box[k]!, p[v * 3 + k]!);
      box[k + 3] = Math.max(box[k + 3]!, p[v * 3 + k]!);
    }
    boxes.set(body[v]!, box);
  }
  const all = [...boxes.values()], smallest = Math.max(1.6, ...[0, 1, 2].map((k) => (Math.max(...all.map((b) => b[k + 3]!)) - Math.min(...all.map((b) => b[k]!))) * SMALLEST));

  // The vertex farthest from the middle of its body stands for the cell: corners and tips keep their place. In the top and
  // bottom rows height counts most, or a minaret would shrink away from its cone.
  const cells = new Map<string, { at: number; far: number }>(), cellOf: Array<{ at: number; far: number } | null> = [];
  for (let v = 0; v < count; v++) {
    const b = boxes.get(body[v]!)!, size = [0, 1, 2].map((k) => b[k + 3]! - b[k]!);
    if (Math.max(...size) < smallest) {
      cellOf.push(null);
      continue;
    }
    const step = [Math.max(0.9, size[0]! / 3), Math.max(1.5, size[1]! / 5), Math.max(0.9, size[2]! / 3)];
    const last = [0, 1, 2].map((k) => Math.max(0, Math.ceil(size[k]! / step[k]! - 1e-3) - 1));
    const at = [0, 1, 2].map((k) => Math.min(Math.floor((p[v * 3 + k]! - b[k]!) / step[k]! + 1e-4), last[k]!)), key = `${body[v]}|${at.join()}`;
    const far = [0, 1, 2].reduce((d, k) => d + (k === 1 && (at[1] === 0 || at[1] === last[1]) ? 20 : 1) * ((p[v * 3 + k]! - (b[k]! + b[k + 3]!) / 2) / (size[k]! || 1)) ** 2, 0);
    const cell = cells.get(key);
    if (!cell) cells.set(key, { at: v, far });
    else if (far > cell.far) Object.assign(cell, { at: v, far });
    cellOf.push(cells.get(key)!);
  }

  const out = { positions: [] as number[], normals: [] as number[], uvs: [] as number[], colors: [] as number[], materials: [] as number[] };
  const made = new Map<string, number>(), seen = new Set<string>(), faces: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const corner = [indices[i]!, indices[i + 1]!, indices[i + 2]!], at = corner.map((v) => cellOf[v]?.at ?? -1);
    if (at.includes(-1) || at[0] === at[1] || at[1] === at[2] || at[2] === at[0]) continue;
    const id = [...at].sort((a, b) => a - b).join();
    if (seen.has(id)) continue;
    seen.add(id);
    for (let k = 0; k < 3; k++) {
      const v = corner[k]!, n = [normals[v * 3]!, normals[v * 3 + 1]!, normals[v * 3 + 2]!];
      // One vertex per cell, material and rough direction, so edges stay sharp.
      const key = `${at[k]}|${n.map((c) => Math.round(c)).join()}|${mesh.materials[v]}`;
      let index = made.get(key);
      if (index === undefined) {
        made.set(key, (index = out.materials.length));
        out.positions.push(p[at[k]! * 3]!, p[at[k]! * 3 + 1]!, p[at[k]! * 3 + 2]!);
        out.normals.push(...n);
        out.uvs.push(mesh.uvs[v * 2]!, mesh.uvs[v * 2 + 1]!);
        out.colors.push(...mesh.colors.subarray(v * 4, v * 4 + 4));
        out.materials.push(mesh.materials[v]!);
      }
      faces.push(index);
    }
  }
  return {
    positions: Float32Array.from(out.positions), normals: Float32Array.from(out.normals), uvs: Float32Array.from(out.uvs),
    colors: Uint8Array.from(out.colors), materials: Float32Array.from(out.materials), indices: Uint32Array.from(faces),
  };
}

/** Number of the connected body of every vertex; vertices at the same place belong together. */
export function bodies(p: Float32Array, indices: Uint32Array): Int32Array {
  const parent = new Int32Array(p.length / 3).map((_, i) => i), places = new Map<string, number>();
  const root = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  for (let v = 0; v < parent.length; v++) {
    const key = `${Math.round(p[v * 3]! * 50)},${Math.round(p[v * 3 + 1]! * 50)},${Math.round(p[v * 3 + 2]! * 50)}`, first = places.get(key);
    if (first === undefined) places.set(key, v);
    else parent[v] = root(first);
  }
  for (let i = 0; i < indices.length; i += 3) for (let k = 1; k < 3; k++) parent[root(indices[i + k]!)] = root(indices[i]!);
  return parent.map((_, i) => root(i));
}
