import { RenderPipeline, type Node, type PassNode, type PerspectiveCamera, type Scene, type TextureNode, type UniformNode, type WebGPURenderer } from 'three/webgpu';
import { float, Fn, luminance, min, mix, mrt, output, pass, rtt, smoothstep, uniform, vec3, vec4, velocity } from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { fsr1 } from 'three/addons/tsl/display/FSR1Node.js';
import { fxaa } from 'three/addons/tsl/display/FXAANode.js';
import { smaa } from 'three/addons/tsl/display/SMAANode.js';
import { traa } from 'three/addons/tsl/display/TRAANode.js';
import type { QualityPreset } from '@contracts';
import { ambientOcclusion } from './ambient-occlusion.ts';
import { develop, exposure, finish } from './look.ts';

export type Effects = Pick<QualityPreset, 'ambientOcclusion' | 'bloom' | 'antialias'> & {
  /** The scene has fewer pixels than the canvas and is enlarged along its edges (AMD FSR 1), not smeared by the browser. */
  enlarge: boolean;
};

/** Exposed brightness where glow starts. A sunlit white wall reaches about 1. */
const GLOW_START = 1.6;
/** The sun disc is thousands of times brighter than a lamp; past this it glows no more. */
const GLOW_LIMIT = 14;

/** The edge filters see steps of 0.1 or more; stronger input lets them find the soft edges of walls in shade too. */
const EDGE_GAIN = 1.8;
/** 0 = as sharp as it gets, 2 = not at all. */
const SHARPNESS = 0.22;

/** scene → occlusion → (temporal antialiasing) → glow → film and grade → (edge antialiasing) → (enlarging) → vignette → canvas. */
export class PostChain {
  readonly scenePass: PassNode;
  readonly occlusion: UniformNode<'float', number> = uniform(1);
  readonly glow: UniformNode<'float', number> = uniform(0.12);
  readonly #pipeline: RenderPipeline;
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

    let light: Node<'vec4'> = this.scenePass.getTextureNode('output') as unknown as Node<'vec4'>;
    if (effects.ambientOcclusion) {
      const ao = ambientOcclusion(this.scenePass, camera, this.occlusion);
      this.#owned.push(ao);
      this.#sized.push((s) => ao.setScale(s));
      const source = light;
      light = Fn(() => {
        // Occlusion belongs to the light of the sky: surfaces in full sun keep most of theirs, and no corner turns black.
        const sunlit = smoothstep(0.35, 1.1, luminance(source.rgb).mul(exposure));
        const left = mix(float(0.22), 1, ao.node);
        return vec4(source.rgb.mul(mix(left, 1, sunlit.mul(0.6))), source.a);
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
    }
    if (effects.bloom) {
      const exposed = vec4(min(light.rgb.mul(exposure), vec3(GLOW_LIMIT)), 1);
      const glow = bloom(exposed, 1, 0.1, GLOW_START);
      glow.smoothWidth.value = 1.2;
      this.#owned.push(glow);
      this.#sized.push((s) => glow.setResolutionScale(0.5 * s));
      const source = light;
      light = vec4(source.rgb.add((glow as unknown as Node<'vec4'>).rgb.mul(this.glow).div(exposure)), source.a) as unknown as Node<'vec4'>;
    }

    let picture: Node<'vec3'> = develop(light.rgb as Node<'vec3'>);
    if (effects.antialias === 'fxaa' || effects.antialias === 'smaa') {
      const flat = rtt(vec4(picture.mul(EDGE_GAIN), 1), null, null, { depthBuffer: false });
      const node = effects.antialias === 'fxaa' ? fxaa(flat) : smaa(flat);
      this.#owned.push(flat, node);
      this.#sized.push((s) => flat.setResolutionScale(s));
      if ('setSize' in node) {
        const setSize = node.setSize.bind(node);
        node.setSize = (w, h) => setSize(Math.floor(w * this.#scale), Math.floor(h * this.#scale));
      }
      picture = (node as unknown as Node<'vec4'>).rgb.div(EDGE_GAIN) as Node<'vec3'>;
      if (effects.enlarge) {
        const small = rtt(vec4(picture, 1), null, null, { depthBuffer: false }), large = fsr1(small as unknown as Node<'vec4'>, SHARPNESS);
        this.#owned.push(small, large);
        this.#sized.push((s) => small.setResolutionScale(s));
        picture = (large as unknown as Node<'vec4'>).rgb as Node<'vec3'>;
      }
    }
    this.#pipeline = new RenderPipeline(renderer, vec4(finish(picture), 1));
    // `develop` already did the film curve and the colour space.
    this.#pipeline.outputColorTransform = false;
  }

  /** Pixels of the scene per pixel of the canvas, along one side. */
  set scale(scale: number) {
    if (scale === this.#scale) return;
    this.#scale = scale;
    for (const size of this.#sized) size(scale);
  }

  render(): void {
    this.#pipeline.render();
  }

  dispose(): void {
    for (const x of this.#owned) x.dispose();
    this.#pipeline.dispose();
  }
}
