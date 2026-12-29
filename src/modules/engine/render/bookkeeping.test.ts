import { BufferGeometry, type WebGPURenderer } from 'three/webgpu';
import { expect, it, vi } from 'vitest';
import { keepBooks, readBetweenFrames } from './bookkeeping.ts';

interface Entry { name: string; geometry: BufferGeometry; onGeometryDispose(): void; dispose(): void }

/** The renderer's records as three.js 0.188 keeps them, without a graphics card. */
function books() {
  const records = new Set<Entry>(), drawn = new Set<Entry>(), forgotten: string[] = [], asked: string[] = [], shader = { usedTimes: 0 }, vertexProgram = { usedTimes: 0 }, pipeline = { usedTimes: 0, vertexProgram };
  const inside = {
    _objects: {
      createRenderObject(name: string, geometry: BufferGeometry): Entry {
        const e: Entry = {
          name, geometry, onGeometryDispose: () => void asked.push(name),
          dispose() {
            e.geometry.removeEventListener('dispose', e.onGeometryDispose);
            inside._bindings.deleteForRender(e);
            records.delete(e);
          },
        };
        geometry.addEventListener('dispose', e.onGeometryDispose);
        records.add(e);
        return e;
      },
    },
    _bindings: { get: (e: Entry) => ({ initialized: drawn.has(e) }), delete() {}, deleteForRender: (e: Entry) => void forgotten.push(e.name) },
    _nodes: { getForRender: () => (shader.usedTimes++, shader), get: (e: Entry) => ({ nodeBuilderState: drawn.has(e) ? shader : undefined }) },
    _pipelines: { getForRender: () => pipeline },
  };
  keepBooks(inside as unknown as WebGPURenderer);
  return { inside, records, drawn, forgotten, asked, shader, pipeline, vertexProgram };
}

it('ends the record of a thing with its geometry, also after an exchange', () => {
  const { inside, records, drawn } = books(), a = new BufferGeometry(), b = new BufferGeometry();
  const first = inside._objects.createRenderObject('first', a), second = inside._objects.createRenderObject('second', a);
  drawn.add(first).add(second);
  // As `RenderObject.setGeometry` does it.
  second.geometry.removeEventListener('dispose', second.onGeometryDispose);
  second.geometry = b;
  b.addEventListener('dispose', second.onGeometryDispose);
  a.dispose();
  expect([...records]).toEqual([second]);
  b.dispose();
  expect(records.size).toBe(0);
});

it('takes nothing off the list of the shared buffers that was never drawn', () => {
  const { inside, drawn, forgotten } = books(), a = new BufferGeometry(), b = new BufferGeometry();
  drawn.add(inside._objects.createRenderObject('drawn', a));
  inside._objects.createRenderObject('left out', b);
  b.dispose();
  a.dispose();
  expect(forgotten).toEqual(['drawn']);
});

it('asks nothing of a thing that leaves without ever having had a shader', () => {
  const { inside, records, drawn, asked } = books(), a = new BufferGeometry(), b = new BufferGeometry();
  drawn.add(inside._objects.createRenderObject('drawn', a));
  inside._objects.createRenderObject('left out', b);
  b.dispose();
  a.dispose();
  expect(asked).toEqual(['drawn']);
  expect(records.size).toBe(0);
});

it('counts one user more for every shader, once', () => {
  const { inside, shader, pipeline, vertexProgram } = books(), e = inside._objects.createRenderObject('x', new BufferGeometry());
  for (let k = 0; k < 3; k++) {
    (inside._nodes.getForRender as (e: Entry) => unknown)(e);
    (inside._pipelines.getForRender as (e: Entry) => unknown)(e);
  }
  expect([shader.usedTimes, pipeline.usedTimes, vertexProgram.usedTimes]).toEqual([4, 1, 1]);
});

it('asks for a picture between two frames and only once it is there', async () => {
  vi.useFakeTimers();
  const answers = [1, 1, 2], sync = {}, gl = { TIMEOUT_EXPIRED: 1, CONDITION_SATISFIED: 2, WAIT_FAILED: 3, SYNC_GPU_COMMANDS_COMPLETE: 4, fenceSync: () => sync, flush() {}, clientWaitSync: vi.fn(() => answers.shift() ?? 3), deleteSync: vi.fn() };
  const utils = { _clientWaitAsync: () => Promise.resolve() };
  readBetweenFrames({ backend: { gl, utils } } as unknown as WebGPURenderer);
  let there = false;
  const picture = utils._clientWaitAsync().then(() => (there = true));
  // Not in the task that has just ordered the frame.
  expect(gl.clientWaitSync).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(9);
  expect(there).toBe(false);
  await vi.advanceTimersByTimeAsync(4);
  await picture;
  expect(there).toBe(true);
  expect(gl.deleteSync).toHaveBeenCalledWith(sync);
  // Lost card: the reading fails instead of waiting for ever.
  const lost = expect(utils._clientWaitAsync()).rejects.toThrow();
  await vi.advanceTimersByTimeAsync(5);
  await lost;
  vi.useRealTimers();
});
