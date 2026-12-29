import { RenderPipeline, UnsignedByteType, type Node, type PassNode, type PerspectiveCamera, type Scene, type TextureNode, type UniformNode, type WebGPURenderer } from 'three/webgpu';
import { float, Fn, luminance, min, mix, pass, rtt, smoothstep, textureSize, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import type { QualityPreset } from '@contracts';
import type { PostEffect } from '@contracts/ext/render.ts';
import { grain } from '@kit/render/fade.ts';
import { ambientOcclusion } from './ambient-occlusion.ts';
import { contact } from './contact.ts';
import { edges } from './edges.ts';
import { enlarge } from './enlarge.ts';
import { grade } from './grade.ts';
import { develop, exposure, finish } from './look.ts';
import type { MotionBlur } from './motion.ts';
import type { Movers } from './movers.ts';
import { SmallPicture } from './small-picture.ts';
import { Steady } from './steady.ts';

export type Effects = Pick<QualityPreset, 'level' | 'ambientOcclusion' | 'bloom' | 'antialias'>;

/** Pictures in which an effect is painted although there is nothing to see: its shaders are written now and not when the fog comes. */
const WARM_UP = 8;

/** Exposed brightness where glow starts. A sunlit white wall reaches about 1. */
const GLOW_START = 1.6;
/** The sun disc is thousands of times brighter than a lamp; past this it glows no more. */
const GLOW_LIMIT = 14;

/** Shares of the five blurs, from narrow to wide. */
const GLOW_RINGS = [1.5, 0.95, 0.85, 0.75, 0.23];

/** What is bright enough to glow, in a quarter of the size: four reads that see all 16 pixels, so no lamp flickers in and out. */
const lights = (scene: TextureNode): Node<'vec4'> => Fn(() => {
  const texel = vec2(1).div(vec2(textureSize(scene as unknown as Node<'vec4'>, 0))).toConst(), sum = vec3(0).toVar();
  for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const c = min(scene.sample(uv().add(texel.mul(vec2(x, y)))).rgb.mul(exposure), vec3(GLOW_LIMIT)).toConst();
    sum.addAssign(c.mul(smoothstep(GLOW_START, GLOW_START + 1.2, luminance(c))));
  }
  return vec4(sum.mul(0.25), 1);
})() as unknown as Node<'vec4'>;

/**
 * scene → motion blur → occlusion → effects of other modules → glow, film and grade → smoothing over time and enlarging → sharp surfaces, vignette → canvas.
 * With `fxaa` instead of `traa`: → smooth edges, sharp surfaces → enlarging, vignette. A scene in full size then skips the enlarging: its edge filter paints the canvas itself.
 */
export class PostChain {
  readonly scenePass: PassNode;
  readonly occlusion: UniformNode<'float', number> = uniform(1);
  readonly glow: UniformNode<'float', number> = uniform(0.12);
  readonly steady: Steady | undefined;
  readonly #whole: RenderPipeline;
  /** The scene has fewer pixels than the canvas and is enlarged along its edges, not smeared by the browser. */
  readonly #enlarged: RenderPipeline | undefined;
  /** The one of the two that paints the canvas, and one whose shader is on its way. */
  #shown: RenderPipeline | undefined;
  #coming: RenderPipeline | undefined;
  #scale = 1;
  readonly #owned: Array<{ dispose(): void }> = [];
  /** Everything before the enlarging works in the size of the scene. */
  readonly #sized: Array<(scale: number) => void> = [];

  readonly #added: Array<{ effect: PostEffect; picture: SmallPicture }> = [];
  #warm = 0;

  constructor(renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera, effects: Effects, motion: MotionBlur, movers: Movers, added: readonly PostEffect[] = []) {
    this.scenePass = pass(scene, camera, { samples: 0 });
    this.#owned.push(this.scenePass);
    this.#sized.push((s) => this.scenePass.setResolutionScale(s));

    /** The scene as a texture, for effects that read it in several places. */
    const source = this.scenePass.getTextureNode('output') as unknown as TextureNode;
    let light = motion.blur(source, this.scenePass);
    if (effects.ambientOcclusion) {
      const thorough = effects.level === 'high' || effects.level === 'ultra';
      const ao = (thorough ? ambientOcclusion : contact)(this.scenePass, camera, this.occlusion);
      this.#owned.push(ao);
      this.#sized.push((s) => ao.setScale(s));
      const before = light;
      light = Fn(() => {
        // Occlusion belongs to the light of the sky: surfaces in full sun keep most of theirs, and no corner turns black.
        const sunlit = smoothstep(0.35, 1.1, luminance(before.rgb).mul(exposure));
        const left = mix(float(0.22), 1, ao.node);
        return vec4(before.rgb.mul(mix(left, 1, sunlit.mul(0.6))), before.a);
      })() as unknown as Node<'vec4'>;
    }
    for (const effect of added) {
      const picture = new SmallPicture(this.scenePass, camera, effect);
      this.#owned.push(picture);
      this.#sized.push((s) => picture.setScale(s));
      this.#added.push({ effect, picture });
      light = vec4(effect.blend(light.rgb as Node<'vec3'>, picture.node), light.a) as unknown as Node<'vec4'>;
    }
    if (effects.bloom) {
      const glow = bloom(lights(source), 1, 0.1, -1);
      glow.smoothWidth.value = 0.01;
      // three.js blurs a half-size picture; here every blur is twice as wide, so the narrow ones take over from the wide ones.
      GLOW_RINGS.forEach((share, i) => glow.bloomTintColors[i]!.setScalar(share));
      this.#owned.push(glow);
      this.#sized.push((s) => glow.setResolutionScale(0.25 * s));
      const before = light;
      light = vec4(before.rgb.add((glow as unknown as Node<'vec4'>).rgb.mul(this.glow).div(exposure)), before.a) as unknown as Node<'vec4'>;
    }

    const picture = grade(develop(light.rgb as Node<'vec3'>)).toConst() as unknown as Node<'vec3'>;
    if (effects.antialias === 'none') {
      this.#whole = this.#print(renderer, picture);
      return;
    }
    // Eight bits are enough for a finished picture; noise of one bit keeps the sky from showing them.
    const flatly = vec4(picture.add(grain().sub(0.5).div(255)), luminance(picture)) as unknown as Node<'vec4'>;
    if (effects.antialias === 'traa') {
      const steady = (this.steady = new Steady(renderer, this.scenePass, camera, flatly, movers));
      this.#owned.push(steady);
      this.#sized.push((s) => (steady.scale = s));
      this.#whole = this.#print(renderer, steady.picture);
      return;
    }
    const options = { depthBuffer: false, type: UnsignedByteType };
    const flat = rtt(flatly, null, null, options), smooth = edges(flat), small = rtt(smooth, null, null, options);
    this.#owned.push(flat, small);
    this.#sized.push((s) => flat.setResolutionScale(s), (s) => small.setResolutionScale(s));
    this.#whole = this.#print(renderer, smooth.rgb as Node<'vec3'>);
    this.#enlarged = this.#print(renderer, enlarge(small));
  }

  /** The last pass, straight onto the canvas. */
  #print(renderer: WebGPURenderer, picture: Node<'vec3'>): RenderPipeline {
    const pipeline = new RenderPipeline(renderer, vec4(finish(picture), 1));
    // `develop` already did the film curve and the colour space.
    pipeline.outputColorTransform = false;
    return pipeline;
  }

  /** Pixels of the scene per pixel of the canvas, along one side. */
  set scale(scale: number) {
    if (scale === this.#scale) return;
    this.#scale = scale;
    for (const size of this.#sized) size(scale);
  }

  /** `built` = no shader was missing in the last picture. */
  render(built: boolean): void {
    if (built && this.#warm < WARM_UP) this.#warm++;
    for (const { effect, picture } of this.#added) picture.running = effect.active || this.#warm < WARM_UP;
    this.steady?.render(built);
    const wanted = this.#scale < 1 && this.#enlarged ? this.#enlarged : this.#whole;
    this.#shown ??= wanted;
    if (wanted !== this.#shown) {
      wanted.render();
      // Its shader is built in the background, and until then it paints nothing: the canvas would be black. So the other one paints over it.
      if (built && this.#coming === wanted) {
        this.#shown = wanted;
        this.#coming = undefined;
      } else {
        this.#coming = wanted;
        this.#shown.render();
      }
      return;
    }
    wanted.render();
  }

  dispose(): void {
    for (const x of this.#owned) x.dispose();
    this.#whole.dispose();
    this.#enlarged?.dispose();
  }
}
