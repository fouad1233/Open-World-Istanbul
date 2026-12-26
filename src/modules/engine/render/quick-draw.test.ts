import { expect, it } from 'vitest';
import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, type Object3D } from 'three/webgpu';
import { QuickDraw, type Insides, type RenderObject } from './quick-draw.ts';

type Draws = Parameters<QuickDraw['draw']>;

/** A renderer that only counts: one shader with one plain value `glow`, all things share it. */
function setup() {
  const material = new MeshBasicMaterial(), context = {}, lights = {}, glow = { value: 1 }, counts = { long: 0, short: 0, sent: 0, arrays: 0 };
  const texture = { id: 1, version: 1 }, state = { updateNodes: [], updateBeforeNodes: [], updateAfterNodes: [] };
  const frame = { renderId: 1, frameId: 1, object: null, camera: null, updateNode: () => {}, updateBeforeNode: () => {} };
  const inside = {
    backend: { draw: () => counts.short++, updateBinding: () => counts.sent++ }, _currentRenderContext: context,
    _nodes: { nodeFrame: frame, getNodeFrameForRender: () => frame, getCacheKey: () => 7, updateGroup: () => false },
    _pipelines: { isReady: () => true }, _geometries: { updateForRender: () => counts.arrays++ },
    _textures: { get: () => ({ generation: 1 }) }, _attributes: { disposeVersion: 0, get: () => ({}) },
  };
  const quick = QuickDraw.of(inside as unknown as Insides)!, records = new Map<Object3D, RenderObject>();
  const thing = (): Mesh => new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(9), 3)), material);
  const record = (o: Mesh): RenderObject => {
    let r = records.get(o);
    if (!r) {
      const groups = [{ bindings: [{ isSampledTexture: true, texture }, { isNodeUniformsGroup: true, groupNode: { shared: false }, uniforms: [{ getValue: () => glow.value }], update: () => true }] }];
      r = {
        object: o, material, scene: {}, lightsNode: lights, context, geometry: o.geometry, camera: null, group: null, drawRange: null,
        getNodeBuilderState: () => state, getBindings: () => groups, getAttributes: () => Object.values(o.geometry.attributes), dispose: () => records.delete(o),
      } as unknown as RenderObject;
      records.set(o, r);
    }
    return r;
  };
  const draw = (o: Mesh): void => {
    if (quick.draw(o, material as unknown as Draws[1], null, lights, null, undefined)) return;
    counts.long++;
    inside._pipelines.isReady.call(null, ...([record(o)] as unknown as []));
    quick.drawn(o, material as unknown as Draws[1], lights, undefined);
  };
  /** A picture with all of them; what it cost. */
  const picture = (...things: Mesh[]): typeof counts => {
    frame.renderId++;
    Object.assign(counts, { long: 0, short: 0, sent: 0, arrays: 0 });
    things.forEach(draw);
    return { ...counts };
  };
  return { thing, picture, record, glow, texture, material };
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
