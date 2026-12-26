import { expect, it } from 'vitest';
import { BackSide, BufferAttribute, BufferGeometry, DoubleSide, FrontSide, Mesh, MeshBasicMaterial, type Object3D } from 'three/webgpu';
import { QuickDraw, type Insides, type RenderObject } from './quick-draw.ts';

type Draws = Parameters<QuickDraw['draw']>;

/** A renderer that only counts: one shader with one plain value `glow`, all things share it. */
function setup() {
  const material = new MeshBasicMaterial(), context = {}, other = {}, buffers = new Set<object>(), lights = {}, glow = { value: 1 }, counts = { long: 0, short: 0, sent: 0, arrays: 0 };
  const texture = { id: 1, version: 1 }, lamps = { key: 7, asked: 0 };
  const before = { getUpdateBeforeType: () => 'frame' }, state = { updateNodes: [], updateBeforeNodes: [before], updateAfterNodes: [] };
  const frame = { renderId: 1, frameId: 1, object: null, camera: null, updateNode: () => {}, updateBeforeNode: () => lamps.asked++ };
  const inside = {
    backend: { draw: () => counts.short++, updateBinding: (b: object) => {
      counts.sent++;
      if ('camera' in b) buffers.add(b);
    } }, _currentRenderContext: context,
    _nodes: { nodeFrame: frame, getNodeFrameForRender: () => frame, getCacheKey: () => lamps.key, updateGroup: () => true },
    _pipelines: { isReady: () => true }, _geometries: { updateForRender: () => counts.arrays++ },
    _textures: { get: () => ({ generation: 1 }) }, _attributes: { disposeVersion: 0, get: () => ({}) },
  };
  /** Lives as long as somebody uses it. */
  const shared = new Map<unknown, object>();
  const quick = QuickDraw.of(inside as unknown as Insides)!, records = new Map<string, RenderObject>();
  const thing = (): Mesh => new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(9), 3)), material);
  const record = (o: Mesh, pass = ''): RenderObject => {
    const context = inside._currentRenderContext, key = o.uuid + pass + (context === other);
    let r = records.get(key);
    if (!r) {
      if (![...records.values()].some((r) => r.context === context)) shared.set(context, { isNodeUniformsGroup: true, groupNode: { shared: true }, camera: 1, update: () => true });
      const groups = [{ bindings: [shared.get(context)!, { isSampledTexture: true, texture }, { isNodeUniformsGroup: true, groupNode: { shared: false }, uniforms: [{ getValue: () => glow.value }], update: () => true }] }];
      r = {
        object: o, material, scene: {}, lightsNode: lights, context, geometry: o.geometry, camera: null, group: null, drawRange: null,
        getNodeBuilderState: () => state, getBindings: () => groups, getAttributes: () => Object.values(o.geometry.attributes), dispose: () => records.delete(key),
      } as unknown as RenderObject;
      records.set(key, r);
    }
    return r;
  };
  const draw = (o: Mesh, pass?: string): void => {
    if (quick.draw(o, material as unknown as Draws[1], null, lights, null, pass)) return;
    counts.long++;
    inside._pipelines.isReady.call(null, ...([record(o, pass)] as unknown as []));
    quick.drawn(o, material as unknown as Draws[1], lights, pass);
  };
  /** A picture with all of them; what it cost. */
  const picture = (...things: Mesh[]): typeof counts => {
    frame.renderId++;
    Object.assign(counts, { long: 0, short: 0, sent: 0, arrays: 0 });
    buffers.clear();
    for (const o of things) draw(o);
    return { ...counts, sent: counts.sent - buffers.size };
  };
  /** Glass: the back, then the front. */
  const glass = (o: Mesh): typeof counts => {
    frame.renderId++;
    Object.assign(counts, { long: 0, short: 0, sent: 0, arrays: 0 });
    material.side = BackSide;
    draw(o, 'backSide');
    material.side = FrontSide;
    draw(o);
    material.side = DoubleSide;
    return { ...counts };
  };
  /** The same things in another pass, a shadow map for example. */
  const elsewhere = (...things: Mesh[]): typeof counts => {
    const here = inside._currentRenderContext;
    inside._currentRenderContext = other;
    const cost = picture(...things);
    inside._currentRenderContext = here;
    return cost;
  };
  return { thing, lamps, picture, elsewhere, buffers, glass, record, glow, texture, material };
}

it('takes the long way once, then the short one', () => {
  const { thing, picture } = setup(), a = thing(), b = thing();
  expect(picture(a, b)).toMatchObject({ long: 2 });
  expect(picture(a, b)).toEqual({ long: 0, short: 2, sent: 0, arrays: 0 });
});

it('sends only what is new about one thing', () => {
  const { thing, picture } = setup(), a = thing(), b = thing();
  picture(a, b);
  a.position.x = 3;
  a.updateMatrixWorld();
  expect(picture(a, b)).toEqual({ long: 0, short: 2, sent: 1, arrays: 0 });
  b.geometry.attributes.position!.needsUpdate = true;
  expect(picture(a, b)).toEqual({ long: 0, short: 2, sent: 0, arrays: 1 });
});

it('a value they share reaches all of them, a new picture on the wall takes the long way', () => {
  const { thing, picture, glow, texture } = setup(), a = thing(), b = thing();
  picture(a, b);
  glow.value = 2;
  expect(picture(a, b)).toMatchObject({ long: 0, sent: 2 });
  texture.version++;
  expect(picture(a, b)).toMatchObject({ long: 2 });
  expect(picture(a, b)).toMatchObject({ long: 0 });
});

it('notices other arrays, a new version of the material and records that are gone', () => {
  const { thing, picture, record, material } = setup(), a = thing(), b = thing();
  picture(a, b);
  a.geometry.setAttribute('position', new BufferAttribute(new Float32Array(9), 3));
  expect(picture(a, b)).toMatchObject({ long: 1, short: 1 });
  material.needsUpdate = true;
  expect(picture(a, b)).toMatchObject({ long: 2 });
  record(a).dispose();
  expect(picture(a, b)).toMatchObject({ long: 1, short: 1 });
});

it('keeps the back and the front of glass apart', () => {
  const { thing, glass } = setup(), a = thing();
  expect(glass(a)).toMatchObject({ long: 2 });
  expect(glass(a)).toMatchObject({ long: 0, short: 2 });
});

it('every pass has shared buffers of its own, and new ones after the last thing has gone', () => {
  const { thing, picture, elsewhere, buffers, record } = setup(), a = thing(), b = thing(), used = (): unknown => [...buffers][0];
  picture(a, b);
  picture(a, b);
  const first = used();
  elsewhere(a, b);
  elsewhere(a, b);
  expect(used()).not.toBe(first);
  record(a).dispose();
  record(b).dispose();
  picture(a, b);
  picture(a, b);
  expect(buffers.size).toBe(1);
  expect(used()).not.toBe(first);
});

it('asks nothing of the old shader once the lights are others', () => {
  const { thing, picture, lamps } = setup(), a = thing(), b = thing();
  picture(a, b);
  picture(a, b);
  expect(lamps.asked).toBe(1);
  lamps.key = 8;
  expect(picture(a, b)).toMatchObject({ long: 2 });
  expect(lamps.asked).toBe(1);
  expect(picture(a, b)).toMatchObject({ long: 0 });
});
