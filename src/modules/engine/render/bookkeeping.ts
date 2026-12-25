import type { BufferGeometry, WebGPURenderer } from 'three/webgpu';

/** The record of one thing in one pass: the thing, its vertices, its buffers, its shader. */
interface RenderObject { readonly geometry: BufferGeometry; onGeometryDispose(): void; dispose(): void }
interface Counted { usedTimes: number; kept?: true }

/** What this file needs of the insides of three.js 0.188. Another version without them is left as it is. */
interface Insides {
  _objects?: { createRenderObject?(...about: unknown[]): RenderObject };
  _bindings?: { get(object: RenderObject): { initialized?: boolean }; delete(object: RenderObject): unknown; deleteForRender?(object: RenderObject): void };
  _nodes?: { getForRender?(object: RenderObject): Counted };
  _pipelines?: { getForRender?(object: RenderObject, promises?: Promise<unknown>[] | null): Counted & { vertexProgram?: Counted; fragmentProgram?: Counted } };
}

/**
 * Repairs of the renderer's records, for a city whose streets come and go:
 * - A record ends with the geometry of its thing. The renderer waits for the material, and ours are shared and live for ever: every quarter one
 *   passes through would leave some 40 MB behind.
 * - What was looked up but never drawn is not taken off the list of those who use the shared buffers, because it was never on it. Otherwise the
 *   buffers are destroyed while everybody needs them, and the picture stays black.
 * - Shaders stay when their last user leaves. Whoever comes back must not wait until they are built again.
 */
export function keepBooks(renderer: WebGPURenderer): void {
  const { _objects: objects, _bindings: bindings, _nodes: nodes, _pipelines: pipelines } = renderer as unknown as Insides;
  const create = objects?.createRenderObject, forget = bindings?.deleteForRender, build = nodes?.getForRender, find = pipelines?.getForRender;
  if (!create || !forget || !build || !find) return;

  objects.createRenderObject = (...about) => {
    const object = create.apply(objects, about), { geometry, onGeometryDispose: clear } = object;
    geometry.removeEventListener('dispose', clear);
    // The renderer moves this listener along when the thing gets another geometry.
    object.onGeometryDispose = () => {
      clear();
      object.dispose();
    };
    geometry.addEventListener('dispose', object.onGeometryDispose);
    return object;
  };

  bindings.deleteForRender = (object) => {
    if (bindings.get(object).initialized) forget.call(bindings, object);
    else bindings.delete(object);
  };

  nodes.getForRender = (object) => keep(build.call(nodes, object));
  pipelines.getForRender = (object, promises) => {
    const pipeline = find.call(pipelines, object, promises);
    if (pipeline && !pipeline.kept) {
      keep(pipeline);
      if (pipeline.vertexProgram) keep(pipeline.vertexProgram);
      if (pipeline.fragmentProgram) keep(pipeline.fragmentProgram);
    }
    return pipeline;
  };
}

/** One user more than there really are. */
function keep<T extends Counted>(shared: T): T {
  if (!shared.kept) {
    shared.kept = true;
    shared.usedTimes++;
  }
  return shared;
}
