import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, DynamicDrawUsage } from 'three/webgpu';

/** Two triangles per four vertices: 0 1 2, 0 2 3. */
export function quadIndex(quads: number): BufferAttribute {
  const out = quads * 4 < 65536 ? new Uint16Array(quads * 6) : new Uint32Array(quads * 6);
  for (let i = 0; i < quads; i++) out.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
  return new BufferAttribute(out, 1);
}

/** Numbered corners without a place of their own: the shader puts them somewhere. One instance attribute of `size` numbers. */
export function numberedQuads(quads: number, name: string, size: number, capacity: number): { geometry: InstancedBufferGeometry; list: InstancedBufferAttribute } {
  const geometry = new InstancedBufferGeometry(), list = new InstancedBufferAttribute(new Float32Array(capacity * size), size);
  // The renderer needs these two to build its layout.
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(quads * 12), 3));
  geometry.setAttribute('normal', new BufferAttribute(new Float32Array(quads * 12), 3));
  geometry.setIndex(quadIndex(quads));
  list.setUsage(DynamicDrawUsage);
  geometry.setAttribute(name, list);
  geometry.instanceCount = 0;
  return { geometry, list };
}

/** Sends the first `count` instances to the graphics card. */
export function send(geometry: InstancedBufferGeometry, list: InstancedBufferAttribute, count: number): void {
  geometry.instanceCount = count;
  if (!count) return;
  list.clearUpdateRanges();
  list.addUpdateRange(0, count * list.itemSize);
  list.needsUpdate = true;
}
