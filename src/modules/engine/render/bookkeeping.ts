import type { BufferGeometry, WebGPURenderer } from 'three/webgpu';

/** The record of one thing in one pass: the thing, its vertices, its buffers, its shader. */
interface RenderObject { readonly geometry: BufferGeometry; onGeometryDispose(): void; dispose(): void }
interface Counted { usedTimes: number; kept?: true }

/** What this file needs of the insides of three.js 0.188. Another version without them is left as it is. */
interface Insides {
  _objects?: { createRenderObject?(...about: unknown[]): RenderObject };
  _bindings?: { get(object: RenderObject): { initialized?: boolean }; delete(object: RenderObject): unknown; deleteForRender?(object: RenderObject): void };
  _nodes?: { getForRender?(object: RenderObject): Counted; get(object: RenderObject): { nodeBuilderState?: unknown } };
  _pipelines?: { getForRender?(object: RenderObject, promises?: Promise<unknown>[] | null): Counted & { vertexProgram?: Counted; fragmentProgram?: Counted } };
}

/**
 * Repairs of the renderer's records, for a city whose streets come and go:
 * - A record ends with the geometry of its thing. The renderer waits for the material, and ours are shared and live for ever: every quarter one
 *   passes through would leave some 40 MB behind.
 * - What was looked up but never drawn is not taken off the list of those who use the shared buffers, because it was never on it. Otherwise the
 *   buffers are destroyed while everybody needs them, and the picture stays black.
 * - What was looked up but left out of the picture for lack of time (`shader-gate.ts`) has no shader yet. When it leaves, the renderer asks its record for
 *   buffers of its own and has the shader written for that: between two pictures, when the list of lights is empty. All others of its kind
 *   would take that shader from then on, and streets and roofs would lie in a shade that nothing throws.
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
      if (nodes.get(object).nodeBuilderState) clear();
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

/** Milliseconds between two looks at whether the graphics card is done. */
const LOOK_AGAIN = 4;

/**
 * WebGL2, which is what phones with Samsung's own graphics chip get: a picture is handed over only when the graphics process has worked through
 * everything it was told so far, and the page stands still until then. three.js asks right after it has ordered a whole new frame, the worst
 * moment of all. Between two frames there is nothing left to wait for.
 */
export function readBetweenFrames(renderer: WebGPURenderer): void {
  const { gl, utils } = renderer.backend as unknown as { gl?: WebGL2RenderingContext; utils?: { _clientWaitAsync?(): Promise<void> } };
  if (!gl || !utils?._clientWaitAsync) return;
  utils._clientWaitAsync = () => {
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    return new Promise((done, fail) => {
      const look = (): void => {
        const state = sync ? gl.clientWaitSync(sync, 0, 0) : gl.WAIT_FAILED;
        if (state === gl.TIMEOUT_EXPIRED) return void setTimeout(look, LOOK_AGAIN);
        gl.deleteSync(sync);
        if (state === gl.WAIT_FAILED) fail(new Error('The graphics card is lost'));
        else done();
      };
      setTimeout(look, LOOK_AGAIN);
    });
  };
}
