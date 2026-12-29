import {
  BoxGeometry, BufferAttribute, BufferGeometry, BackSide, HalfFloatType, InstancedBufferGeometry, Matrix4, Mesh, NearestFilter, NodeMaterial, OrthographicCamera, QuadMesh, RenderPipeline, RenderTarget, Scene, UnsignedByteType, Vector2,
  type Node, type PassNode, type PerspectiveCamera, type TextureNode, type WebGPURenderer,
} from 'three/webgpu';
import { abs, Discard, float, Fn, instanceIndex, int, ivec2, max, min, positionGeometry, texture, uniform, uniformArray, uv, varying, vec2, vec4 } from 'three/tsl';
import { grainStep } from '@kit/render/fade.ts';
import { surfaceDetail } from '@kit/render/surface-textures.ts';
import { sharpening } from './edges.ts';
import { MOST, type Movers } from './movers.ts';
import { metresOf } from './small-picture.ts';
import { Eye, GOLDEN, ROUND, shift, SHIFTS } from './steady-math.ts';
import { kernelFor, mixed } from './steady-mix.ts';
import { surface } from './steady-way.ts';

type I2 = Node<'ivec2'>;
type V4 = Node<'vec4'>;

/** Halvings of the sharpening on the canvas, 0 = as sharp as it gets. */
const SOFTER = 0.5;

/**
 * Smoothing over time and enlarging in one step. Every picture of the scene looks at another part of its pixels; each pixel of the canvas collects
 * what it was shown so far, follows its surface when the camera or a thing moves, and forgets when that surface was hidden.
 * small picture → way of every pixel (scene size) → mixing with the past (canvas size) → sharpened by whoever paints the canvas.
 */
export class Steady {
  /** The calm picture, sharpened, for the last pass. */
  readonly picture: Node<'vec3'>;
  readonly #renderer: WebGPURenderer;
  readonly #camera: PerspectiveCamera;
  readonly #movers: Movers;
  readonly #small: RenderTarget;
  readonly #ways: [RenderTarget, RenderTarget];
  readonly #pasts: [RenderTarget, RenderTarget];
  readonly #develop: RenderPipeline;
  readonly #stage = new Scene();
  readonly #nobody = new OrthographicCamera();
  readonly #boxes: Mesh<InstancedBufferGeometry, NodeMaterial>;
  readonly #all: NodeMaterial;
  readonly #mix = new QuadMesh(new NodeMaterial());
  readonly #oldWay: TextureNode;
  readonly #newWay: TextureNode;
  readonly #oldPast: TextureNode;
  readonly #newPast: TextureNode;

  readonly #size = uniform(new Vector2(1, 1));
  readonly #canvas = uniform(new Vector2(1, 1));
  readonly #shift = uniform(new Vector2());
  readonly #lens = uniform(new Vector2(1, 1));
  readonly #kernel = uniform(new Vector2(1, 1));
  readonly #known = uniform(0);
  readonly #knownWay = uniform(0);
  /** From the frame of the camera into the last picture, for everything that stands. */
  readonly #toPast = uniform(new Matrix4());

  readonly #eye = new Eye();
  readonly #straight = new Matrix4();
  readonly #view = new Matrix4();
  readonly #lastView = new Matrix4();
  #scale = 1;
  #turn = 0;
  #age = 0;
  /** All its shaders have worked once. */
  #proved = false;

  /** `picture` = the finished picture in the size of the scene, its brightness in alpha. */
  constructor(renderer: WebGPURenderer, scenePass: PassNode, camera: PerspectiveCamera, picture: Node<'vec4'>, movers: Movers) {
    this.#renderer = renderer;
    this.#camera = camera;
    this.#movers = movers;
    const target = (name: string, options: object): RenderTarget => {
      const t = new RenderTarget(1, 1, { depthBuffer: false, ...options });
      t.texture.name = name;
      return t;
    };
    const nearest = { type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter };
    this.#small = target('steady_small', { type: UnsignedByteType });
    this.#ways = [target('steady_way_a', nearest), target('steady_way_b', nearest)];
    this.#pasts = [target('steady_past_a', { type: HalfFloatType }), target('steady_past_b', { type: HalfFloatType })];
    this.#oldWay = texture(this.#ways[1].texture);
    this.#newWay = texture(this.#ways[0].texture);
    this.#oldPast = texture(this.#pasts[1].texture);
    this.#newPast = texture(this.#pasts[0].texture);

    this.#develop = new RenderPipeline(renderer, picture as never);
    // The film curve is in it already.
    this.#develop.outputColorTransform = false;

    const small = texture(this.#small.texture), about = {
      depth: scenePass.getTextureNode('depth') as TextureNode, reversed: renderer.reversedDepthBuffer, metres: metresOf(camera), scene: scenePass.getTextureNode('output') as TextureNode, picture: small,
      past: this.#oldWay, known: this.#knownWay, lens: this.#lens, size: this.#size, shift: this.#shift,
    };
    this.#all = quiet('render / way');
    this.#all.vertexNode = vec4(positionGeometry.xy, 0, 1);
    this.#all.fragmentNode = Fn(() => {
      const s = surface(about);
      return s.way(this.#toPast.mul(s.place).toConst() as unknown as V4);
    })() as unknown as Node;
    const boxed = quiet('render / way of movers'), box = varying(float(instanceIndex)), toBox = uniformArray(movers.toBox, 'mat4'), toPast = uniformArray(movers.toPast, 'mat4');
    boxed.side = BackSide;
    boxed.vertexNode = (uniformArray(movers.toPicture, 'mat4').element(instanceIndex) as unknown as { mul(v: unknown): Node }).mul(vec4(positionGeometry, 1));
    boxed.fragmentNode = Fn(() => {
      const s = surface(about), i = int(box.add(0.5)).toConst(), inside = (toBox.element(i) as unknown as { mul(v: unknown): V4 }).mul(s.place).toConst(), q = abs(inside.xyz).toConst();
      Discard(max(q.x, max(q.y, q.z)).greaterThan(1));
      return s.way((toPast.element(i) as unknown as { mul(v: unknown): V4 }).mul(s.place).toConst() as unknown as V4, inside.w.greaterThan(1.5) as unknown as Node<'bool'>);
    })() as unknown as Node;
    const whole = new BufferGeometry(), cube = new BoxGeometry(2, 2, 2), many = new InstancedBufferGeometry();
    whole.setAttribute('position', new BufferAttribute(new Float32Array([-1, 3, 0, -1, -1, 0, 3, -1, 0]), 3));
    many.setAttribute('position', cube.getAttribute('position'));
    many.setIndex(cube.getIndex());
    many.instanceCount = MOST;
    this.#boxes = new Mesh(many, boxed);
    this.#boxes.renderOrder = 1;
    const everything = new Mesh(whole, this.#all);
    everything.frustumCulled = this.#boxes.frustumCulled = false;
    this.#stage.add(everything, this.#boxes);

    const { material } = this.#mix as unknown as { material: NodeMaterial };
    Object.assign(material, { name: 'render / steady', depthTest: false, depthWrite: false });
    material.fragmentNode = mixed({ picture: small, way: this.#newWay, past: this.#oldPast, size: this.#size, canvas: this.#canvas, shift: this.#shift, kernel: this.#kernel, known: this.#known }) as unknown as Node;
    this.#mix.name = 'Steady';

    this.picture = Fn(() => {
      const size = ivec2(this.#canvas).toConst(), here = ivec2(uv().mul(this.#canvas)).toConst();
      const read = (x: number, y: number): V4 => (this.#newPast as unknown as { load(p: I2): V4 }).load(min(max(here.add(ivec2(x, y)) as never, ivec2(0) as never), size.sub(1) as never) as unknown as I2).toConst() as unknown as V4;
      const m = read(0, 0);
      return m.rgb.add(sharpening(m, [read(0, -1), read(1, 0), read(0, 1), read(-1, 0)], SOFTER)).clamp(0, 1);
    })() as unknown as Node<'vec3'>;
  }

  /** Pictures since the past was forgotten. After `ROUND` of them the camera has looked through all parts of its pixels. */
  get age(): number {
    return this.#age;
  }

  /** Pictures a pixel has collected at most, things with a way of their own. */
  get state(): string {
    return `${Math.min(this.#age, ROUND)} of ${ROUND} pictures, ${this.#movers.count} movers`;
  }

  /** What was collected so far shows another light. */
  forget(): void {
    this.#age = 0;
  }

  set scale(scale: number) {
    this.#scale = scale;
  }

  /**
   * Draws the scene and everything after it up to the calm picture. `built` = no shader was missing in the last picture.
   * The camera is a little off its place meanwhile and exactly there again afterwards.
   */
  render(built: boolean): void {
    const renderer = this.#renderer, camera = this.#camera;
    this.#measure();
    if (built) this.#proved = true;
    camera.updateMatrixWorld();
    const { projectionMatrix: lens, projectionMatrixInverse: back } = camera;
    if (this.#eye.follow(camera) || !this.#proved) this.#age = 0;
    this.#known.value = this.#age > 0 ? 1 : 0;
    this.#turn = (this.#turn + 1) % (ROUND * 64);
    const [x, y] = SHIFTS[this.#turn % ROUND]!, { x: width, y: height } = this.#size.value;
    this.#shift.value.set(x, y);
    this.#lens.value.set(1 / lens.elements[0]!, 1 / lens.elements[5]!);
    this.#view.multiplyMatrices(lens, camera.matrixWorldInverse);
    this.#toPast.value.multiplyMatrices(this.#lastView, camera.matrixWorld);
    this.#movers.arrange(this.#view, this.#lastView, camera.matrixWorld);
    this.#boxes.visible = this.#movers.count > 0;
    this.#boxes.geometry.instanceCount = this.#movers.count;
    this.#swap();
    const before = renderer.getRenderTarget();
    this.#straight.copy(lens);
    shift(lens, x, y, width, height);
    back.copy(lens).invert();
    grainStep.value = (this.#turn * GOLDEN) % 1;
    surfaceDetail.value = Math.log2(this.#scale);
    try {
      renderer.setRenderTarget(this.#small);
      this.#develop.render();
    } finally {
      grainStep.value = surfaceDetail.value = 0;
      lens.copy(this.#straight);
      back.copy(lens).invert();
    }
    renderer.setRenderTarget(this.#ways[0]);
    renderer.render(this.#stage, this.#nobody);
    renderer.setRenderTarget(this.#pasts[0]);
    this.#mix.render(renderer);
    renderer.setRenderTarget(before);
    this.#knownWay.value = 1;
    this.#lastView.copy(this.#view);
    this.#age++;
  }

  /** What was new becomes the past. */
  #swap(): void {
    this.#ways.reverse();
    this.#pasts.reverse();
    this.#newWay.value = this.#ways[0].texture;
    this.#oldWay.value = this.#ways[1].texture;
    this.#newPast.value = this.#pasts[0].texture;
    this.#oldPast.value = this.#pasts[1].texture;
  }

  /** The scene has as many pixels as its pass gives it, the past as many as the canvas. */
  #measure(): void {
    const canvas = this.#canvas.value, size = this.#size.value, { x: wide, y: high } = canvas, { x: w, y: h } = size;
    this.#renderer.getDrawingBufferSize(canvas);
    size.set(Math.floor(canvas.x * this.#scale), Math.floor(canvas.y * this.#scale));
    this.#kernel.value.set(...kernelFor(canvas.x / size.x));
    if (canvas.x !== wide || canvas.y !== high) {
      for (const t of this.#pasts) t.setSize(canvas.x, canvas.y);
      this.#age = 0;
    }
    if (size.x === w && size.y === h) return;
    this.#small.setSize(size.x, size.y);
    for (const t of this.#ways) t.setSize(size.x, size.y);
    this.#knownWay.value = 0;
  }

  dispose(): void {
    for (const t of [this.#small, ...this.#ways, ...this.#pasts]) t.dispose();
    this.#develop.dispose();
    this.#all.dispose();
    this.#boxes.material.dispose();
    this.#boxes.geometry.dispose();
    (this.#mix.material as NodeMaterial).dispose();
  }
}

function quiet(name: string): NodeMaterial {
  const m = new NodeMaterial();
  m.name = name;
  m.depthTest = m.depthWrite = false;
  return m;
}
