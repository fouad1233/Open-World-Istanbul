import { RenderPipeline, UnsignedByteType, type Node, type PassNode, type PerspectiveCamera, type Scene, type TextureNode, type UniformNode, type WebGPURenderer } from 'three/webgpu';
import { float, Fn, interleavedGradientNoise, luminance, min, mix, mrt, output, pass, rtt, screenCoordinate, smoothstep, textureSize, uniform, uv, vec2, vec3, vec4, velocity } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import type { QualityPreset } from '@contracts';
import { ambientOcclusion } from './ambient-occlusion.ts';
import { edges } from './edges.ts';
import { enlarge } from './enlarge.ts';
import { develop, exposure, finish } from './look.ts';

export type Effects = Pick<QualityPreset, 'ambientOcclusion' | 'bloom' | 'antialias'>;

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
 * scene → occlusion → (temporal antialiasing) → glow, film and grade → smooth edges, sharp surfaces → enlarging, vignette → canvas.
 * A scene in full size skips the enlarging: its edge filter paints the canvas itself.
 */
export class PostChain {
  readonly scenePass: PassNode;
  readonly occlusion: UniformNode<'float', number> = uniform(1);
  readonly glow: UniformNode<'float', number> = uniform(0.12);
  readonly #whole: RenderPipeline;
  /** The scene has fewer pixels than the canvas and is enlarged along its edges, not smeared by the browser. */
  readonly #enlarged: RenderPipeline | undefined;
  #scale = 1;
  readonly #owned: Array<{ dispose(): void }> = [];
  /** Everything before the enlarging works in the size of the scene. */
  readonly #sized: Array<(scale: number) => void> = [];

  constructor(renderer: WebGPURenderer, scene: Scene, camera: PerspectiveCamera, effects: Effects) {
    this.scenePass = pass(scene, camera, { samples: 0 });
    this.#owned.push(this.scenePass);
    this.#sized.push((s) => this.scenePass.setResolutionScale(s));
    const temporal = effects.antialias === 'traa';
    if (temporal) this.scenePass.setMRT(mrt({ output, velocity }));

    /** The scene as a texture, for effects that read it in several places. */
    let source = this.scenePass.getTextureNode('output') as unknown as TextureNode;
    let light = source as unknown as Node<'vec4'>;
    if (effects.ambientOcclusion) {
      const ao = ambientOcclusion(this.scenePass, camera, this.occlusion);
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
    if (temporal) {
      const node = traa(light, this.scenePass.getTextureNode('depth') as TextureNode, this.scenePass.getTextureNode('velocity') as TextureNode, camera);
      // three.js trusts the old picture at every silhouette, which leaves traces of moving objects there. Old and new depth decide
      // everywhere instead; the closest of 3 × 3 texels makes that safe against the jitter. 0.00006 is 1.5 m at 50 m.
      node.edgeDepthDiff = 2;
      node.depthThreshold = 0.00006;
      this.#owned.push(node);
      light = node as unknown as Node<'vec4'>;
      source = (node as unknown as { getTextureNode(): TextureNode }).getTextureNode();
    }
    if (effects.bloom) {
      const glow = bloom(lights(source as TextureNode), 1, 0.1, -1);
      glow.smoothWidth.value = 0.01;
      // three.js blurs a half-size picture; here every blur is twice as wide, so the narrow ones take over from the wide ones.
      GLOW_RINGS.forEach((share, i) => glow.bloomTintColors[i]!.setScalar(share));
      this.#owned.push(glow);
      this.#sized.push((s) => glow.setResolutionScale(0.25 * s));
      const before = light;
      light = vec4(before.rgb.add((glow as unknown as Node<'vec4'>).rgb.mul(this.glow).div(exposure)), before.a) as unknown as Node<'vec4'>;
    }

    const picture = develop(light.rgb as Node<'vec3'>);
    if (temporal || effects.antialias === 'none') {
      this.#whole = this.#print(renderer, picture);
      return;
    }
    // Eight bits are enough for a finished picture; noise of one bit keeps the sky from showing them.
    const options = { depthBuffer: false, type: UnsignedByteType };
    const noise = interleavedGradientNoise(screenCoordinate.xy).sub(0.5).div(255);
    const flat = rtt(vec4(picture.add(noise), luminance(picture)), null, null, options), smooth = edges(flat), small = rtt(smooth, null, null, options);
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

  render(): void {
    (this.#scale < 1 && this.#enlarged ? this.#enlarged : this.#whole).render();
  }

  dispose(): void {
    for (const x of this.#owned) x.dispose();
    this.#whole.dispose();
    this.#enlarged?.dispose();
  }
}
