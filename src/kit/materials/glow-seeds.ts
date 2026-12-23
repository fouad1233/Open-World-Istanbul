import { MATERIALS } from './table.ts';

const choosy = new Set(MATERIALS.filter((m) => m.lit < 1).map((m) => m.index));

/**
 * Gives every window pane its own number in the fraction of the `material` attribute (index 71 becomes 71.38), so at
 * night the whole pane is lit or dark and neighbours differ. A pane = triangles that share vertices. Returns the same
 * array when the mesh has no windows, otherwise a copy. Call it once per mesh, best in the worker that builds it.
 */
export function glowSeeds(materials: Float32Array, positions: ArrayLike<number>, indices: ArrayLike<number>): Float32Array {
  if (!materials.some((m) => choosy.has(Math.floor(m)))) return materials;
  const parent = new Int32Array(materials.length).map((_, i) => i);
  const root = (i: number): number => {
    while (parent[i] !== i) i = parent[i] = parent[parent[i]!]!;
    return i;
  };
  const join = (a: number, b: number): void => {
    const [x, y] = [root(a), root(b)];
    // The lowest vertex represents the pane, whatever the order of its triangles.
    if (x !== y) parent[Math.max(x, y)] = Math.min(x, y);
  };
  for (let i = 0; i < indices.length; i += 3) {
    if (!choosy.has(Math.floor(materials[indices[i]!]!))) continue;
    join(indices[i]!, indices[i + 1]!);
    join(indices[i]!, indices[i + 2]!);
  }
  const out = materials.slice();
  for (let i = 0; i < out.length; i++) {
    const id = Math.floor(out[i]!);
    if (!choosy.has(id)) continue;
    const r = root(i) * 3;
    const h = Math.sin(positions[r]! * 12.9898 + positions[r + 1]! * 78.233 + positions[r + 2]! * 37.719) * 43758.5453;
    out[i] = id + 0.02 + (h - Math.floor(h)) * 0.96;
  }
  return out;
}
