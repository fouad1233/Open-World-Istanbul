import { AgXToneMapping, GPUTimer, PCFShadowMap, PerspectiveCamera, Scene, type Object3D, type WebGPURenderer } from 'three/webgpu';
import type { GameContext, QualityLevel, QualityPreset, RenderService } from '@contracts';
import { showDeviceLoss } from './device-loss.ts';
import { ExposureMeter } from './exposure-meter.ts';
import { Governor } from './governor.ts';
import { createRenderer, type GpuInfo } from './gpu.ts';
import { updateMatrices } from './matrices.ts';
import { PostChain, type Effects } from './post-chain.ts';
import { guessLevel, LEVELS, pixelRatio, presetFor } from './quality.ts';

const MEMORY_KEY = 'owi.render.auto';
/** Frames between two GPU time measurements; each one costs a small readback. */
const TIMER_EVERY = 20;

/** The render service: renderer, scene, camera, quality and the picture of every frame. */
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
  readonly gpu: GpuInfo;
  readonly meter: ExposureMeter;

  readonly #ctx: GameContext;
  readonly #host: HTMLElement;
  readonly #observer: ResizeObserver;
  readonly #governor: Governor;
  readonly #timer: GPUTimer;
  readonly #off: Array<() => void> = [];
  /** Developer switches on top of the preset. */
  readonly #effects: Partial<Effects> = {};
  /** `?shot`: fixed quality, exposure without delay. */
  readonly #still: boolean;
  /** `?quality=` wins over the setting and is not saved. */
  readonly #forced: QualityLevel | undefined;
  #quality: QualityPreset;
  #chain: PostChain | undefined;
  #chainStale = true;
  #resized = true;
  #lost = false;
  #last = 0;
  #frame = 0;
  #night: () => number = () => 0;

  private constructor(ctx: GameContext, renderer: WebGPURenderer, gpu: GpuInfo) {
    this.#ctx = ctx;
    this.renderer = renderer;
    this.gpu = gpu;
    this.backend = gpu.backend;
    this.#still = ctx.params.has('shot');
    this.#forced = LEVELS.find((l) => l === ctx.params.get('quality'));
    const guess = guessLevel({
      gpu, cores: navigator.hardwareConcurrency || 4, memory: (navigator as { deviceMemory?: number }).deviceMemory ?? 8,
      mobile: /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Macintosh/.test(navigator.userAgent)),
    });
    this.#governor = new Governor(remembered(gpu.name, guess.max) ?? guess.level, guess.max);
    this.#quality = presetFor(this.#level(), ctx.settings.all());

    // Without a reversed depth buffer 0.1 m would make far walls flicker.
    this.camera = new PerspectiveCamera(ctx.settings.get('fov'), 1, renderer.reversedDepthBuffer ? 0.1 : 0.3, 60000);
    this.camera.name = 'player-camera';
    this.scene.name = 'world';
    this.scene.matrixWorldAutoUpdate = false;
    renderer.toneMapping = AgXToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    // The kernel owns the loop: one kernel frame is one renderer frame.
    renderer.frameAutoUpdate = false;
    this.meter = new ExposureMeter(renderer);
    this.#timer = new GPUTimer(renderer);

    this.#host = document.getElementById('game') ?? document.body;
    this.#host.append(renderer.domElement);
    this.#observer = new ResizeObserver(() => (this.#resized = true));
    this.#observer.observe(this.#host);
    const report = renderer.onDeviceLost;
    renderer.onDeviceLost = (info) => {
      report.call(renderer, info);
      this.#lost = true;
      showDeviceLoss(this.#host, ctx.settings.get('language'));
    };
    this.#off.push(ctx.events.on('settings:changed', ({ key }) => {
      if (key === 'quality' || key === 'shadows' || key === 'viewDistance') this.#applyQuality();
      if (key === 'renderScale') this.#resized = true;
      if (key === 'fov') {
        this.camera.fov = ctx.settings.get('fov');
        this.camera.updateProjectionMatrix();
      }
    }));
    this.#resize();
    this.#addDebug();
    ctx.log('render').info(`${gpu.backend} "${gpu.name}"${gpu.software ? ' (software)' : ''}, quality ${this.#quality.level}`);
  }

  get quality(): Readonly<QualityPreset> {
    return this.#quality;
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement as HTMLCanvasElement;
  }

  /** Where the meter learns how dark the hour is. */
  followNight(night: () => number): void {
    this.#night = night;
  }

  render(dt: number): void {
    if (this.#lost) return;
    const started = performance.now(), { renderer, stats } = this;
    // Everything drawn since the last frame counts, also what other modules rendered into textures.
    stats.drawCalls = renderer.info.render.drawCalls;
    stats.triangles = Math.round(renderer.info.render.triangles);
    this.#govern(started);
    if (this.#resized) this.#resize();
    if (this.#chainStale) this.#rebuild();

    renderer.updateFrame(dt);
    updateMatrices(this.scene);
    const timed = !this.#still && this.#frame++ % TIMER_EVERY === 0;
    if (timed) this.#timer.begin();
    this.#chain!.render();
    if (timed) void this.#timer.end().then((r) => (stats.gpuMs = r ? r.delta : 0));
    this.meter.update(dt, this.#night(), this.#still);
    stats.frameMs += (performance.now() - started - stats.frameMs) * 0.08;
  }

  async precompile(object: Object3D): Promise<void> {
    if (this.#lost) return;
    if (this.#chainStale) this.#rebuild();
    const { renderer } = this, pass = this.#chain!.scenePass;
    // Compiling looks only at what is visible from the camera; for this moment everything is.
    const hidden: Object3D[] = [], culled: Object3D[] = [];
    object.traverse((o) => {
      if (!o.visible) hidden.push(o);
      if (o.frustumCulled) culled.push(o);
    });
    for (const o of hidden) o.visible = true;
    for (const o of culled) o.frustumCulled = false;
    const target = renderer.getRenderTarget(), mrt = renderer.getMRT();
    renderer.setRenderTarget(pass.renderTarget);
    renderer.setMRT(pass.getMRT());
    let done: Promise<void>;
    try {
      done = renderer.compileAsync(object, this.camera, this.scene);
    } finally {
      renderer.setRenderTarget(target);
      renderer.setMRT(mrt);
      for (const o of hidden) o.visible = false;
      for (const o of culled) o.frustumCulled = true;
    }
    await done;
  }

  /** The picture as the player sees it, without the interface. */
  capture(): Promise<Blob> {
    this.render(0);
    return new Promise((done, fail) => this.canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('The picture is empty'))), 'image/png'));
  }

  dispose(): void {
    for (const off of this.#off) off();
    this.#observer.disconnect();
    this.#chain?.dispose();
    this.meter.dispose();
    this.canvas.remove();
    this.renderer.dispose();
  }

  #auto(): boolean {
    return !this.#forced && this.#ctx.settings.get('quality') === 'auto';
  }

  #level(): QualityLevel {
    if (this.#forced) return this.#forced;
    const wish = this.#ctx.settings.get('quality');
    // Screenshots show the game as it is meant to look, even from a machine without a graphics card.
    return wish !== 'auto' ? wish : this.#still ? 'high' : this.#governor.level;
  }

  #applyQuality(): void {
    this.#quality = presetFor(this.#level(), this.#ctx.settings.all());
    this.#chainStale = this.#resized = true;
    this.#governor.restart();
    this.#ctx.events.emit('render:quality', { quality: this.#quality });
  }

  #govern(now: number): void {
    const interval = now - this.#last;
    this.#last = now;
    if (this.#still || !this.#auto() || interval > 1e5) return;
    const change = this.#governor.frame(interval, this.stats.gpuMs);
    if (change === 'scale') this.#resized = true;
    if (change === 'level') {
      this.#ctx.log('render').info(`quality is now ${this.#governor.level}`);
      remember(this.gpu.name, this.#governor.level);
      this.#applyQuality();
    }
  }

  #rebuild(): void {
    this.#chainStale = false;
    this.#chain?.dispose();
    const { ambientOcclusion, bloom, antialias } = this.#quality;
    this.#chain = new PostChain(this.renderer, this.scene, this.camera, { ambientOcclusion, bloom, antialias, ...this.#effects });
    this.meter.source = this.#chain.scenePass.renderTarget.texture;
  }

  #resize(): void {
    this.#resized = false;
    const width = Math.max(1, this.#host.clientWidth), height = Math.max(1, this.#host.clientHeight);
    const scale = this.#ctx.settings.get('renderScale') * (this.#auto() && !this.#still ? this.#governor.scale : 1);
    this.renderer.setPixelRatio(pixelRatio(this.#quality.level, width, height, devicePixelRatio, scale));
    this.renderer.setSize(width, height, false);
    if (width === this.size.width && height === this.size.height) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.size.width = width;
    this.size.height = height;
    this.#ctx.events.emit('render:resize', { width, height });
  }

  #addDebug(): void {
    const { debug, settings } = this.#ctx, { stats, renderer, meter } = this;
    const flag = (key: 'ambientOcclusion' | 'bloom'): { get(): boolean; set(v: boolean): void } => ({
      get: () => this.#effects[key] ?? this.#quality[key],
      set: (v) => {
        this.#effects[key] = v;
        this.#chainStale = true;
      },
    });
    const AA = ['none', 'fxaa', 'smaa', 'traa'] as const;
    this.#off.push(
      debug.value('Render', 'backend', () => `${this.backend} ${this.gpu.name}`),
      debug.value('Render', 'quality', () => `${this.#quality.level}${this.#auto() ? ' (auto)' : ''}, ${renderer.domElement.width}×${renderer.domElement.height}`),
      debug.value('Render', 'draw calls', () => stats.drawCalls),
      debug.value('Render', 'triangles', () => `${(stats.triangles / 1e6).toFixed(2)} M`),
      debug.value('Render', 'CPU / GPU ms', () => `${stats.frameMs.toFixed(1)} / ${stats.gpuMs ? stats.gpuMs.toFixed(1) : '?'}`),
      debug.value('Render', 'GPU memory', () => `${Math.round(renderer.info.memory.total / 2 ** 20)} MB, ${renderer.info.memory.geometries} geometries, ${renderer.info.memory.textures} textures`),
      debug.value('Render', 'exposure', () => `${renderer.toneMappingExposure.toFixed(2)} (scene ${meter.measured.toFixed(3)})`),
      debug.action('Render', 'next quality', () => settings.set('quality', LEVELS[(LEVELS.indexOf(this.#quality.level) + 1) % LEVELS.length]!)),
      debug.action('Render', 'auto quality', () => settings.set('quality', 'auto')),
      debug.toggle('Render', 'ambient occlusion', flag('ambientOcclusion')),
      debug.toggle('Render', 'bloom', flag('bloom')),
      debug.slider('Render', 'antialias (none, FXAA, SMAA, TRAA)', {
        min: 0, max: 3, step: 1, get: () => AA.indexOf(this.#effects.antialias ?? this.#quality.antialias),
        set: (v) => {
          this.#effects.antialias = AA[v]!;
          this.#chainStale = true;
        },
      }),
      debug.toggle('Render', 'automatic exposure', { get: () => meter.automatic, set: (v) => (meter.automatic = v) }),
      debug.slider('Render', 'exposure bias', { min: 0.25, max: 4, step: 0.05, get: () => meter.bias, set: (v) => (meter.bias = v) }),
    );
  }
}

/** The level that worked last time on this graphics card, so the game does not search again at every start. */
function remembered(card: string, max: QualityLevel): QualityLevel | undefined {
  try {
    const [name, level] = (localStorage.getItem(MEMORY_KEY) ?? '').split('|');
    return name === card ? LEVELS.find((l) => l === level && LEVELS.indexOf(l) <= LEVELS.indexOf(max)) : undefined;
  } catch {
    return undefined;
  }
}

function remember(card: string, level: QualityLevel): void {
  try {
    localStorage.setItem(MEMORY_KEY, `${card}|${level}`);
  } catch {
    // Storage is blocked: the search starts again next time.
  }
}
