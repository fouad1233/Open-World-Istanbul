import { AgXToneMapping, PCFShadowMap, PerspectiveCamera, Scene, type Object3D, type WebGPURenderer } from 'three/webgpu';
import type { GameContext, QualityPreset, RenderService } from '@contracts';
import { addDefaultLight } from './default-light.ts';
import { createRenderer, type GpuInfo } from './gpu.ts';
import { PRESETS } from './presets.ts';

/** The render service: renderer, scene, camera, canvas size and the picture of every frame. */
export class RenderSystem implements RenderService {
  static async create(ctx: GameContext): Promise<RenderSystem> {
    const { renderer, gpu } = await createRenderer(ctx.params.has('webgl'), ctx.log('render'));
    return new RenderSystem(ctx, renderer, gpu);
  }

  readonly renderer: WebGPURenderer;
  readonly scene = new Scene();
  readonly camera: PerspectiveCamera;
  readonly backend: 'webgpu' | 'webgl2';
  readonly size = { width: 1, height: 1 };
  readonly stats = { drawCalls: 0, triangles: 0, gpuMs: 0, frameMs: 0 };
  quality: Readonly<QualityPreset> = PRESETS.high;

  readonly #ctx: GameContext;
  readonly #host: HTMLElement;
  readonly #observer: ResizeObserver;
  #resized = true;

  private constructor(ctx: GameContext, renderer: WebGPURenderer, gpu: GpuInfo) {
    this.#ctx = ctx;
    this.renderer = renderer;
    this.backend = gpu.backend;
    this.camera = new PerspectiveCamera(ctx.settings.get('fov'), 1, renderer.reversedDepthBuffer ? 0.1 : 0.3, 60000);
    this.camera.name = 'player-camera';
    this.scene.name = 'world';
    renderer.toneMapping = AgXToneMapping;
    renderer.shadowMap.enabled = ctx.settings.get('shadows');
    renderer.shadowMap.type = PCFShadowMap;
    // The kernel owns the loop: one kernel frame is one renderer frame.
    renderer.frameAutoUpdate = false;

    this.#host = document.getElementById('game') ?? document.body;
    this.#host.append(renderer.domElement);
    this.#observer = new ResizeObserver(() => (this.#resized = true));
    this.#observer.observe(this.#host);
    this.#resize();
  }

  addDefaultLight(): void {
    addDefaultLight(this.scene);
  }

  render(_dt: number): void {
    const started = performance.now();
    if (this.#resized) this.#resize();
    this.renderer.updateFrame();
    this.renderer.render(this.scene, this.camera);
    const { drawCalls, triangles } = this.renderer.info.render;
    this.stats.drawCalls = drawCalls;
    this.stats.triangles = triangles;
    this.stats.frameMs += (performance.now() - started - this.stats.frameMs) * 0.1;
  }

  async precompile(object: Object3D): Promise<void> {
    await this.renderer.compileAsync(object, this.camera, this.scene);
  }

  capture(): Promise<Blob> {
    this.render(0);
    return new Promise((done, fail) => this.renderer.domElement.toBlob((blob) => (blob ? done(blob) : fail(new Error('The picture is empty'))), 'image/png'));
  }

  dispose(): void {
    this.#observer.disconnect();
    this.renderer.domElement.remove();
    this.renderer.dispose();
  }

  #resize(): void {
    this.#resized = false;
    const width = Math.max(1, this.#host.clientWidth), height = Math.max(1, this.#host.clientHeight);
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5) * this.quality.renderScale);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.size.width = width;
    this.size.height = height;
    this.#ctx.events.emit('render:resize', { width, height });
  }
}
