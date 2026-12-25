import { expect, it, vi } from 'vitest';
import type { WebGPURenderer } from 'three/webgpu';
import { ShaderGate } from './shader-gate.ts';

interface Thing { name: string; slow?: boolean }

/** The insides of the renderer the gate takes hold of, with its book-keeping of who uses the shared buffers. */
function renderer() {
  const data = new Map<Thing, { initialized?: boolean; nodeBuilderState?: unknown }>(), get = (o: Thing) => data.get(o) ?? (data.set(o, {}), data.get(o)!);
  const drawn: string[] = [], forgotten: string[] = [];
  const draw = (o: Thing): void => {
    inside._nodes.getForRender(o);
    get(o).nodeBuilderState = {};
    get(o).initialized = true;
    drawn.push(o.name);
  };
  const inside = {
    _pipelines: { getForRender: () => null },
    _nodes: {
      getForRender: (o: Thing) => {
        if (o.slow) clock += 20;
      },
      get, nodeBuilderCache: new Map(), getForRenderCacheKey: (o: Thing) => o.name,
    },
    _objects: { get: (o: Thing) => o },
    _bindings: { get, delete: (o: Thing) => data.delete(o), deleteForRender: (o: Thing) => void forgotten.push(o.name) },
    _currentRenderContext: null, _renderObjectDirect: draw, _handleObjectFunction: draw,
  };
  let clock = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  return { inside, drawn, forgotten, gate: new ShaderGate(inside as unknown as WebGPURenderer) };
}

it('leaves out what does not fit into the frame, and what was never drawn is not taken off the books', () => {
  const { inside, drawn, forgotten, gate } = renderer(), first: Thing = { name: 'first', slow: true }, late: Thing = { name: 'late', slow: true };
  gate.open();
  inside._renderObjectDirect(first);
  inside._renderObjectDirect(late);
  gate.close();
  expect(drawn).toEqual(['first']);
  expect(gate.compiling).toBe(1);
  // Both are thrown away: only the first one had ever used the shared buffers.
  inside._bindings.deleteForRender(late);
  inside._bindings.deleteForRender(first);
  expect(forgotten).toEqual(['first']);
  vi.restoreAllMocks();
});
