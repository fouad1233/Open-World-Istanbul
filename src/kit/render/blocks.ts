import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from 'three/webgpu';

export interface Block { index: Uint16Array | Uint32Array; center: [number, number, number]; radius: number }

export interface BlockArea { x: number; z: number; count: number }

/** Sorts the triangles of a mesh into squares of `side` metres seen from above. Triangles belong to the square of their middle; with an `area` there are only `count` squares each way from its corner, and what hangs over goes to the nearest. */
export function splitIndex(positions: ArrayLike<number>, index: Uint16Array | Uint32Array, side: number, area?: BlockArea): Block[] {
  const { x: x0, z: z0 } = area ?? { x: 0, z: 0 };
  const at = (sum: number, from: number): number => {
    const i = Math.floor((sum / 3 - from) / side);
    return area ? Math.min(area.count - 1, Math.max(0, i)) : i;
  };
  const n = index.length / 3, cells = new Int32Array(n), number = new Map<number, number>(), sizes: number[] = [];
  for (let t = 0; t < n; t++) {
    const a = index[t * 3]! * 3, b = index[t * 3 + 1]! * 3, c = index[t * 3 + 2]! * 3;
    const key = at(positions[a]! + positions[b]! + positions[c]!, x0) * 65536 + at(positions[a + 2]! + positions[b + 2]! + positions[c + 2]!, z0);
    let cell = number.get(key);
    if (cell === undefined) number.set(key, (cell = sizes.push(0) - 1));
    cells[t] = cell;
    sizes[cell]!++;
  }
  const out = sizes.map((size) => ({ index: index instanceof Uint16Array ? new Uint16Array(size * 3) : new Uint32Array(size * 3), box: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], at: 0 }));
  for (let t = 0; t < n; t++) {
    const o = out[cells[t]!]!, { box } = o;
    for (let k = 0; k < 3; k++) {
      const v = index[t * 3 + k]!;
      o.index[o.at++] = v;
      for (let i = 0; i < 3; i++) {
        const p = positions[v * 3 + i]!;
        if (p < box[i]!) box[i] = p;
        if (p > box[i + 3]!) box[i + 3] = p;
      }
    }
  }
  return out.map(({ index: own, box: [x0, y0, z0, x1, y1, z1] }) => ({ index: own, center: [(x0! + x1!) / 2, (y0! + y1!) / 2, (z0! + z1!) / 2], radius: Math.hypot(x1! - x0!, y1! - y0!, z1! - z0!) / 2 }));
}

/**
 * One large geometry as several that share its vertices, so that only the part in view (or in a shadow map) is drawn.
 * Each block is a draw call. The source is used up; dispose of all blocks together.
 */
export function blocksOf(source: BufferGeometry, side: number, area?: BlockArea): BufferGeometry[] {
  const blocks = splitIndex(source.getAttribute('position').array, source.index!.array as Uint16Array | Uint32Array, side, area);
  if (blocks.length < 2) return [source];
  return blocks.map(({ index, center, radius }) => {
    const g = new BufferGeometry();
    for (const [name, a] of Object.entries(source.attributes)) g.setAttribute(name, a);
    g.setIndex(new BufferAttribute(index, 1));
    g.boundingSphere = new Sphere(new Vector3(...center), radius);
    return g;
  });
}
