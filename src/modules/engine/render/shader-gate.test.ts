import { expect, it, vi } from 'vitest';
import type { WebGPURenderer } from 'three/webgpu';
import { ShaderGate } from './shader-gate.ts';

interface Thing { name: string; slow?: boolean }

/** The insides of the renderer the gate takes hold of. */
function renderer() {
  const data = new Map<Thing, { nodeBuilderState?: unknown }>(), get = (o: Thing) => data.get(o) ?? (data.set(o, {}), data.get(o)!);
  const drawn: string[] = [];
  const draw = (o: Thing): void => {
    inside._nodes.getForRender(o);
    get(o).nodeBuilderState = {};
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
    _currentRenderContext: null, _renderObjectDirect: draw, _handleObjectFunction: draw,
  };
  let clock = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
  return { inside, drawn, gate: new ShaderGate(inside as unknown as WebGPURenderer) };
}

it('leaves out what does not fit into the frame and says so', () => {
  const { inside, drawn, gate } = renderer(), first: Thing = { name: 'first', slow: true }, late: Thing = { name: 'late', slow: true };
  gate.open();
  inside._renderObjectDirect(first);
  inside._renderObjectDirect(late);
  gate.close();
  expect(drawn).toEqual(['first']);
  expect(gate.compiling).toBe(1);
  vi.restoreAllMocks();
});
