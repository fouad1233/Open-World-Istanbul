import { BufferAttribute, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry } from 'three/webgpu';
import { gridIndices } from '@kit/world/index.ts';

/**
 * Flat grid of `cells` x `cells` squares whose vertices carry node numbers (x, z) and a skirt flag (y).
 * The vertex shader looks up the height, so every tile shares this one geometry. The skirt hangs down
 * around the edge and hides the cracks towards neighbours with other cell sizes.
 */
export function gridGeometry(cells: number, step: number, capacity: number): InstancedBufferGeometry {
  const row = cells + 1, inner = row * row, position = new Float32Array((inner + cells * 4) * 3);
  for (let j = 0, k = 0; j < row; j++) for (let i = 0; i < row; i++, k += 3) {
    position[k] = i * step;
    position[k + 2] = j * step;
  }
  // The border once around, clockwise seen from above, repeated one level lower.
  const ring: number[] = [];
  for (let i = 0; i < cells; i++) ring.push(i);
  for (let j = 0; j < cells; j++) ring.push(j * row + cells);
  for (let i = cells; i > 0; i--) ring.push(cells * row + i);
  for (let j = cells; j > 0; j--) ring.push(j * row);
  const top = gridIndices(cells), index = new Uint32Array(top.length + ring.length * 6);
  index.set(top);
  ring.forEach((v, i) => {
    const low = inner + i, next = ring[(i + 1) % ring.length], nextLow = inner + ((i + 1) % ring.length);
    position.set([position[v * 3], 1, position[v * 3 + 2]], low * 3);
    index.set([v, next, low, next, nextLow, low], top.length + i * 6);
  });
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(position, 3));
  g.setIndex(new BufferAttribute(inner + ring.length < 65536 ? Uint16Array.from(index) : index, 1));
  const patch = new InstancedBufferAttribute(new Float32Array(capacity * 4), 4);
  patch.setUsage(DynamicDrawUsage);
  g.setAttribute('square', patch);
  g.instanceCount = 0;
  return g;
}
