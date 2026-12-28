import { expect, test } from 'vitest';
import { QuickDraw, type Insides } from './quick-draw.ts';

/** Cameras are numbers here, and the only value of every shader is the camera. */
const EYE = 1, SUN = 2;

test.each([['three.js itself, because its things are new', false], ['QuickDraw', true]])('a shadow map drawn in between by %s does not leave the camera of the sun behind', (_, known) => {
  const info = { calls: 0 }, nodesSeen = new Map<object, number>(), groupsSeen = new Map<object, number>();
  // As in three.js: a value is asked once in every render call.
  const frame = {
    renderId: 0, frameId: 1, object: null as unknown, camera: EYE,
    updateNode(node: { update(f: unknown): void }) {
      if (nodesSeen.get(node) === frame.renderId) return;
      nodesSeen.set(node, frame.renderId);
      node.update(frame);
    },
    updateBeforeNode: (node: { drawMaps(): void }) => node.drawMaps(),
  };
  const view = { type: 'UniformNode', value: 0, getUpdateType: () => 'render', updateReference: () => null, update: (f: unknown) => void (view.value = (f as { camera: number }).camera) };
  const shadow = {
    getUpdateBeforeType: () => 'render', getUpdateAfterType: () => 'none',
    drawMaps() {
      const { renderId } = frame;
      Object.assign(frame, { renderId: ++info.calls, camera: SUN });
      inside._currentRenderContext = 'map';
      if (known) expect(quick.draw(caster.object as never, caster.material as never, SUN, null, null, undefined)).toBe(true);
      else frame.updateNode(view);
      inside._currentRenderContext = 'picture';
      Object.assign(frame, { renderId, camera: EYE });
    },
  };
  const thing = (before: unknown[], context = 'picture') => {
    const sent = { camera: 0 }, geometry = { attributes: {}, index: null, drawRange: {} }, material = { version: 0 };
    const group = { groupNode: { shared: true }, isNodeUniformsGroup: true, uniforms: [], update: () => sent.camera !== view.value && !!(sent.camera = view.value) };
    const state = { updateNodes: [view], updateBeforeNodes: before, updateAfterNodes: [] }, object = { geometry, receiveShadow: false, matrixWorld: { elements: new Array(16).fill(0) } };
    const record = { object, material, geometry, scene: {}, lightsNode: null, context, getNodeBuilderState: () => state, getBindings: () => [{ bindings: [group] }], getAttributes: () => [], dispose: () => {} };
    return { object, material, record, sent };
  };
  const inside = {
    info, _currentRenderContext: 'picture', _currentSourceMaterial: null, backend: { draw: () => {}, updateBinding: () => {} }, _pipelines: { isReady: () => true }, _geometries: { updateForRender: () => {} },
    _textures: { get: () => ({}) }, _attributes: { disposeVersion: 0, get: () => ({}) },
    _nodes: { nodeFrame: frame, getNodeFrameForRender: () => frame, getCacheKey: () => 1, updateGroup: (b: object) => groupsSeen.get(b) !== frame.renderId && !!groupsSeen.set(b, frame.renderId) },
  };
  const quick = QuickDraw.of(inside as unknown as Insides)!, wall = thing([]), house = thing([shadow]), caster = thing([], 'map');
  frame.renderId = ++info.calls;
  for (const { object, material, record } of [wall, house, caster]) {
    inside._currentRenderContext = record.context;
    (inside._pipelines.isReady as unknown as (o: unknown) => boolean)(record);
    quick.drawn(object as never, material as never, null, undefined);
  }

  inside._currentRenderContext = 'picture';
  frame.renderId = ++info.calls;
  // The depth of the walls comes first and has no light; the first lit thing has the shadow maps drawn.
  for (const { object, material } of [wall, house]) expect(quick.draw(object as never, material as never, EYE, null, null, undefined)).toBe(true);
  expect(wall.sent.camera).toBe(EYE);
  expect(house.sent.camera).toBe(EYE);
});
