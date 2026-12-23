import type { ColliderShape } from '@contracts';

/** Triangles per piece; adding one costs the main thread about a millisecond. */
const PIECE = 1200;

/** Cuts big collision meshes into pieces that can be added one per task. */
export function splitColliders(shapes: readonly ColliderShape[]): ColliderShape[] {
  return shapes.flatMap((shape) => {
    if (shape.shape !== 'mesh' || shape.indices.length <= PIECE * 3) return [shape];
    const out: ColliderShape[] = [];
    for (let start = 0; start < shape.indices.length; start += PIECE * 3) {
      const number = new Map<number, number>(), positions: number[] = [];
      const indices = shape.indices.slice(start, start + PIECE * 3).map((v) => {
        let n = number.get(v);
        if (n === undefined) {
          number.set(v, (n = number.size));
          positions.push(shape.positions[v * 3]!, shape.positions[v * 3 + 1]!, shape.positions[v * 3 + 2]!);
        }
        return n;
      });
      out.push({ shape: 'mesh', positions: Float32Array.from(positions), indices });
    }
    return out;
  });
}

/** Tasks for the main thread: everything simple in one, then one mesh each. */
export function colliderTasks(shapes: readonly ColliderShape[]): ColliderShape[][] {
  const simple = shapes.filter((s) => s.shape !== 'mesh');
  return [...(simple.length ? [simple] : []), ...shapes.filter((s) => s.shape === 'mesh').map((s) => [s])];
}
