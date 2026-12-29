/** Pictures of every plant from 8 sides and 3 heights, taken once at the start by the graphics card itself. They show the level with few leaves, the one they take the place of. */
import {
  BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, NoBlending, NodeMaterial, OrthographicCamera, QuadMesh, RenderTarget, Scene, UnsignedByteType, DoubleSide,
  type Texture, type WebGPURenderer,
} from 'three/webgpu';
import { attribute, cos, Discard, Fn, int, sin, texture, uv as quadUv, varyingProperty, vec2, vec3, vec4, vertexIndex } from 'three/tsl';
import { SHAPES } from '@kit/plants/index.ts';
import { LEAF_CUT } from '@kit/render/foliage.ts';
import { sampleSurface } from '@kit/render/index.ts';
import { readVertex, type F, type I, type PlantScene, type V2, type V3, type V4 } from './plant-nodes.ts';
import { quadIndex } from './quad-geometry.ts';
import { QUADS, STRIDE } from './shapes.ts';

/** Directions around, heights above, and how the shapes are laid out. */
export const AROUND = 8;
export const ELEVATIONS = [5, 30, 65].map((d) => (d * Math.PI) / 180) as [number, number, number];
export const COLUMNS = 8;
export const ROWS = Math.ceil(SHAPES.length / COLUMNS);
/** Room around the plant in its picture. */
export const FRAME = 1.05;

/**
 * `normal`: red and blue the part of it to the right and the part upwards as the picture sees it; what one sees looks towards the eye, so the third part has
 * no sign to keep. Green: the light that gets there. Alpha: how much light leaves let through there, 0 on wood.
 */
export interface PictureAtlas { color: Texture; normal: Texture; cell: readonly [number, number]; dispose(): void }

type Out<T> = T & { assign(v: T): void };
const pass = <T>(type: string, name: string): Out<T> => varyingProperty(type as 'float', name) as unknown as Out<T>;

/** Places every corner of every shape directly into its picture; there is no camera. */
function cameraMaterial(scene: PlantScene, what: 'color' | 'normal', reversed: boolean): NodeMaterial {
  const m = new NodeMaterial();
  m.side = DoubleSide;
  m.blending = NoBlending;
  const uv = pass<V2>('vec2', 'vBakeUv'), look = pass<V3>('vec3', 'vBakeLook'), tone = pass<V3>('vec3', 'vBakeTone');
  m.vertexNode = Fn(() => {
    // shape, direction, height above the ground in radians, row of heights
    const f = attribute<'vec4'>('frame', 'vec4'), shape = scene.shape(f.x.toInt() as I).toVar();
    const v = readVertex(scene.vertices, f.x.toInt().mul(int(STRIDE)).add(int(QUADS[0] * 4)).add(int(vertexIndex)) as I);
    const a = f.y.mul((Math.PI * 2) / AROUND), ce = cos(f.z), se = sin(f.z), to = vec3(sin(a).mul(ce), se, cos(a).mul(ce)), right = vec3(cos(a), 0, sin(a).negate()), up = vec3(sin(a).mul(se).negate(), ce, cos(a).mul(se).negate());
    const p = vec3(v.p.x, v.p.y.max(0).sub(shape.x.mul(0.5)), v.p.z), halfHeight = shape.x.mul(ce).mul(0.5).add(shape.y.mul(se));
    const x = p.dot(right).div(shape.y.mul(FRAME)), y = p.dot(up).div(halfHeight.mul(FRAME)), z = p.dot(to).div(shape.x.add(shape.y)).mul(0.5).add(0.5);
    uv.assign(v.uv);
    look.assign(vec3(v.layer, v.leaf, v.ao) as V3);
    tone.assign((what === 'color' ? v.tint : vec3(v.normal.dot(right), v.normal.dot(up), v.normal.dot(to))) as V3);
    const column = f.x.mod(COLUMNS).mul(AROUND).add(f.y), cx = column.add(x.mul(0.5).add(0.5)).div(COLUMNS * AROUND), cy = f.w.add(y.mul(-0.5).add(0.5)).div(ELEVATIONS.length);
    return vec4(cx.mul(2).sub(1), cy.mul(-2).add(1), reversed ? z : z.oneMinus(), 1);
  })();
  m.fragmentNode = Fn(() => {
    const t = sampleSurface(look.x.add(0.5).toInt() as Node_int, uv);
    Discard(look.y.greaterThan(0.5).and(t.height.lessThan(LEAF_CUT)));
    if (what === 'color') return vec4(tone.mul(t.color).clamp().sqrt(), 1);
    // The single leaves tilt it, as in `leaf-material.ts`.
    const n = tone.normalize().add(vec3(t.normal.xy.mul(1.2), 0)).normalize();
    return vec4(n.x.mul(0.5).add(0.5), look.z.mul(t.ao), n.y.mul(0.5).add(0.5), look.y.mul(look.z));
  })();
  return m;
}
type Node_int = Parameters<typeof sampleSurface>[0];

export function takePictures(renderer: WebGPURenderer, scene: PlantScene, cell: readonly [number, number]): PictureAtlas {
  const [w, h] = [cell[0] * AROUND * COLUMNS, cell[1] * ELEVATIONS.length];
  // Twice the size, one row of shapes at a time; the copy below averages four pixels into one.
  const large = new RenderTarget(w * 2, h * 2, { type: UnsignedByteType, minFilter: LinearFilter, magFilter: LinearFilter, generateMipmaps: false });
  const atlas = (['color', 'normal'] as const).map((name) => {
    const t = new RenderTarget(w, h * ROWS, { type: UnsignedByteType, minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, depthBuffer: false });
    t.texture.name = `plant-${name}`;
    t.texture.anisotropy = 4;
    return t;
  });
  const geometry = new InstancedBufferGeometry(), camera = new OrthographicCamera();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(QUADS[1] * 12), 3));
  geometry.setIndex(quadIndex(QUADS[1]));
  const frames = new InstancedBufferAttribute(new Float32Array(COLUMNS * AROUND * ELEVATIONS.length * 4), 4);
  geometry.setAttribute('frame', frames);

  const before = { target: renderer.getRenderTarget(), clear: renderer.autoClear, alpha: renderer.getClearAlpha() }, trash: Array<{ dispose(): void }> = [geometry, large];
  // The canvas is opaque, so the renderer clears to solid black; round the plants the pictures must stay empty.
  renderer.setClearAlpha(0);
  const copy = new NodeMaterial();
  copy.blending = NoBlending;
  copy.depthTest = copy.depthWrite = false;
  copy.fragmentNode = texture(large.texture, quadUv());
  const quad = new QuadMesh(copy);
  trash.push(copy);
  (['color', 'normal'] as const).forEach((what, k) => {
    const material = cameraMaterial(scene, what, renderer.reversedDepthBuffer), mesh = new Mesh(geometry, material), stage = new Scene(), target = atlas[k]!;
    mesh.frustumCulled = false;
    stage.add(mesh);
    trash.push(material);
    for (let row = 0; row < ROWS; row++) {
      let n = 0;
      for (let i = row * COLUMNS; i < Math.min(SHAPES.length, (row + 1) * COLUMNS); i++) for (let e = 0; e < ELEVATIONS.length; e++) for (let a = 0; a < AROUND; a++) frames.setXYZW(n++, i, a, ELEVATIONS[e]!, e);
      geometry.instanceCount = n;
      frames.needsUpdate = true;
      renderer.autoClear = true;
      renderer.setRenderTarget(large);
      renderer.render(stage, camera);
      target.viewport.set(0, row * h, w, h);
      target.scissor.set(0, row * h, w, h);
      target.scissorTest = true;
      renderer.autoClear = row === 0;
      renderer.setRenderTarget(target);
      quad.render(renderer);
    }
  });
  renderer.setRenderTarget(before.target);
  renderer.autoClear = before.clear;
  renderer.setClearAlpha(before.alpha);
  for (const t of trash) t.dispose();
  return { color: atlas[0]!.texture, normal: atlas[1]!.texture, cell, dispose: () => atlas.forEach((t) => t.dispose()) };
}
