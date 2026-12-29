import { AgXToneMapping, type DirectionalLight, PCFShadowMap, PerspectiveCamera, Quaternion, Scene, Vector3, type Object3D, type WebGPURenderer } from 'three/webgpu';
import type { GameContext, LocalText, QualityLevel, QualityPreset, RenderService } from '@contracts';
import type { PostEffect } from '@contracts/ext/render.ts';
import '@contracts/ext/loading.ts';
import '@contracts/ext/environment.ts';
import '@contracts/ext/heat-test.ts';
import { isHandheld, PACE } from '@contracts/ext/pace.ts';
import { usualMotionBlur } from '@contracts/ext/render.ts';
import { globals } from '@kit/render/globals.ts';
import { normalMaps, setSurfaceResolution } from '@kit/render/surface-textures.ts';
import { keepBooks, readBetweenFrames } from './bookkeeping.ts';
import { Calibration, Lull, type Fit, roomFor } from './calibration.ts';
import { showDeviceLoss } from './device-loss.ts';
import { CardClock } from './card-clock.ts';
import { ExposureMeter } from './exposure-meter.ts';
import { Attempt, BELIEF, DOUBT, keep, recall } from './fit-memory.ts';
import { setGrade } from './grade.ts';
import { balanceFor } from './look.ts';
import { MotionBlur } from './motion.ts';
import { Movers } from './movers.ts';
import { Governor } from './governor.ts';
import { createRenderer, type GpuInfo } from './gpu.ts';
import { updateMatrices } from './matrices.ts';
import { Mirror } from './mirror.ts';
import { Occluders } from './occluders.ts';
import { PostChain, type Effects } from './post-chain.ts';
import { canvasRatio, guessLevel, LEVELS, pixelRatio, presetFor } from './quality.ts';
import { Rehearsal, type Audience } from './rehearsal.ts';
import { ShaderGate } from './shader-gate.ts';
import { ROUND } from './steady-math.ts';

/** Milliseconds between two pictures of a scene that stands still. */
const STANDS = 250;
/** Frames between two GPU time measurements; each one costs a small readback. */
const TIMER_EVERY = 20;
/** What a triangle costs the card, in pixels. About a tenth of its work are corners and shadows, not pixels. */
const TRIANGLE = 0.1;
/** Metres around the camera that must stand before the machine is measured. */
const CITY = 180;
/** Milliseconds: a machine that needs longer for a picture draws none behind a cover while shaders are being built, but one in every PEEK. */
const SLOW = 200, PEEK = 2000;
/** Pictures in a row without a missing shader, and the longest wait for them after a change, in seconds. */
const CALM = 3, PATIENCE = 20;
/** From this share of the canvas on the scene is drawn in full size. */
const WHOLE = 0.96;
const FITTING: LocalText = { tr: 'Görüntü bilgisayarına göre ayarlanıyor', en: 'Fitting the picture to your computer' };

const usual = usualMotionBlur();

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
  readonly #gate: ShaderGate;
  readonly #occluders: Occluders | undefined;
  readonly #mirror: Mirror;
  readonly #motion: MotionBlur;
  readonly #movers = new Movers();
  /** Switch of the F3 panel. */
  #graded = true;
  #governor: Governor;
  /** Only on the first start with this graphics card, and after another wish for the frame rate. */
  #calibration: Calibration | undefined;
  #attempt: Attempt | undefined;
  /** The city stands and has its shaders: now the pictures are weighed. */
  #weighing = false;
  #lull = new Lull();
  /** What was found for the present wish. */
  #fit: Fit | undefined;
  readonly #clock: CardClock;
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
  /** What other modules paint over the scene. */
  readonly #added: PostEffect[] = [];
  #resized = true;
  /** Pixels of the scene per pixel of the canvas, along one side. */
  #sceneScale = 1;
  #lost = false;
  #last = 0;
  #frame = 0;
  /** Pictures in a row without a missing shader. */
  #calm = 0;
  /** When the last preset or search began. */
  #changed = 0;
  /** When the last picture was drawn and how long the one before it took, in milliseconds. */
  #drawn = 0;
  #took = 0;
  readonly #seen = { p: new Vector3(), q: new Quaternion(), fov: 0 };
  readonly #rehearsal: Rehearsal;
  readonly #handheld: boolean;
  #night: () => number = () => 0;

  private constructor(ctx: GameContext, renderer: WebGPURenderer, gpu: GpuInfo) {
    this.#ctx = ctx;
    this.renderer = renderer;
    this.gpu = gpu;
    this.backend = gpu.backend;
    this.#still = ctx.params.has('shot');
    this.#forced = LEVELS.find((l) => l === ctx.params.get('quality'));
    this.#handheld = isHandheld();
    const guess = guessLevel({
      gpu, cores: navigator.hardwareConcurrency || 4, memory: (navigator as { deviceMemory?: number }).deviceMemory ?? 8, mobile: this.#handheld,
    });
    this.#clock = new CardClock(renderer);
    this.#host = document.getElementById('game') ?? document.body;
    this.#governor = new Governor(guess.level, guess.max);
    this.#follow();
    this.#quality = presetFor(this.#level(), ctx.settings.all(), this.#handheld);
    // Before the first material: a weak machine and every phone load 5 MB of surfaces instead of 13 and keep a quarter of them in memory.
    setSurfaceResolution(this.#quality.level === 'low' || this.#handheld ? 512 : 1024, renderer);
    keepBooks(renderer);
    if (!/apple/i.test(gpu.name)) this.#occluders = new Occluders(this.scene);
    readBetweenFrames(renderer);
    this.#gate = new ShaderGate(renderer);
    this.#gate.covered = () => !!ctx.services.tryGet('loading')?.visible;
    this.#rehearsal = new Rehearsal(this.scene);
    this.#gate.rehearsed = this.#rehearsal.parts;

    // Without a reversed depth buffer 0.1 m would make far walls flicker.
    this.camera = new PerspectiveCamera(ctx.settings.get('fov'), 1, renderer.reversedDepthBuffer ? 0.1 : 0.3, 60000);
    this.camera.name = 'player-camera';
    this.scene.name = 'world';
    this.#mirror = new Mirror(renderer, this.scene, this.camera);
    this.#motion = new MotionBlur(this.camera);
    this.scene.matrixWorldAutoUpdate = false;
    renderer.toneMapping = AgXToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = PCFShadowMap;
    // The kernel owns the loop: one kernel frame is one renderer frame.
    renderer.frameAutoUpdate = false;
    this.meter = new ExposureMeter(renderer);

    this.#host.append(renderer.domElement);
    this.#observer = new ResizeObserver(() => (this.#resized = true));
    this.#observer.observe(this.#host);
    const report = renderer.onDeviceLost;
    renderer.onDeviceLost = (info) => {
      report.call(renderer, info);
      this.#lost = true;
      this.#attempt?.fail();
      showDeviceLoss(this.#host, ctx.settings.get('language'));
    };
    this.#off.push(ctx.events.on('env:jump', () => this.#chain?.steady?.forget()), ctx.events.on('settings:changed', ({ key }) => {
      if (key === 'quality' || key === 'fpsLimit') this.#follow();
      if (key === 'quality' || key === 'shadows' || key === 'viewDistance' || this.#level() !== this.#quality.level) this.#applyQuality();
      else if (this.#calibration) this.#cover();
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

  get compiling(): number {
    return this.#gate.compiling;
  }

  get busy(): boolean {
    return !this.#still && (this.#calm < CALM || !!this.#calibration);
  }

  get settled(): boolean {
    // Eight looks into every pixel are enough for a screenshot, and each of them takes seconds without a graphics card.
    return !this.#chain?.steady || this.#chain.steady.age >= (this.#still ? ROUND / 2 : ROUND);
  }

  get sceneSize(): readonly [number, number] {
    const { width, height } = this.renderer.domElement;
    return [Math.round(width * this.#sceneScale), Math.round(height * this.#sceneScale)];
  }

  /** Steps taken because the device throttles, for reports. */
  get heat(): string {
    return this.#governor.heat;
  }

  get exactClock(): boolean {
    return this.#clock.exact;
  }

  get fit(): RenderService['fit'] {
    return this.#auto() && this.#fit ? { ...this.#fit, pictures: this.#wish } : undefined;
  }

  get canvas(): HTMLCanvasElement {
    return this.renderer.domElement as HTMLCanvasElement;
  }

  addPostEffect(effect: PostEffect): () => void {
    this.#added.push(effect);
    this.#chainStale = true;
    return () => {
      const at = this.#added.indexOf(effect);
      if (at < 0) return;
      this.#added.splice(at, 1);
      this.#chainStale = true;
    };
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
    if (this.#stands(started)) return;
    // Unfinished pictures that nobody sees would only keep a slow machine from finishing its shaders.
    if (this.#gate.pending && this.#took > SLOW && started - this.#drawn < PEEK && this.#gate.covered()) return;
    if (this.#resized) this.#resize();
    if (this.#chainStale) this.#rebuild();

    renderer.updateFrame(dt);
    updateMatrices(this.scene);
    this.#occluders?.update(renderer.info.memory.geometries);
    const timed = !this.#still && (this.#frame++ % TIMER_EVERY === 0 || !!this.#calibration);
    if (timed) this.#clock.begin(!!this.#calibration && this.#weighing);
    // A test picture wants everything at once, and a software renderer pays dearly for every unfinished picture in between.
    const { paused } = this.#ctx.time, audience: Audience = this.#gate.covered() ? 'covered' : paused ? 'paused' : 'playing';
    if (!this.#still) this.#gate.open(paused);
    this.#rehearsal.open(audience, !this.#still);
    this.#film();
    try {
      this.#chain!.render(this.#calm > 0);
      this.#mirror.update(dt, this.#handheld ? 'low' : this.#quality.level, this.sceneSize, this.#ctx.services.tryGet('world'), this.#still);
    } finally {
      this.#rehearsal.close(this.#gate.built);
      this.#gate.close();
    }
    this.#calm = this.#gate.compiling ? 0 : this.#calm + 1;
    this.#drawn = performance.now();
    this.#took = this.#drawn - started;
    if (timed) void this.#clock.end().then((ms) => (stats.gpuMs = ms), () => (stats.gpuMs = 0));
    const night = this.#night();
    balanceFor(night);
    this.meter.update(dt, night, this.#still);
    stats.frameMs += (performance.now() - started - stats.frameMs) * 0.08;
  }

  /** Blur of the way and colours of the hour for this picture. */
  #film(): void {
    const { services, settings } = this.#ctx, environment = services.tryGet('environment'), photo = services.tryGet('photos')?.active;
    this.#motion.strength = photo ? 'off' : settings.get('motionBlur') ?? usual;
    this.#motion.update(services.tryGet('player')?.vehicle ?? null, services.tryGet('vehicles')?.all ?? [], this.sceneSize[0]);
    if (this.#chain!.steady) this.#movers.look(services.tryGet('vehicles'), services.tryGet('entities'), this.camera.position);
    const { wetness, snow, sunDirection } = globals;
    setGrade(this.#graded ? settings.get('grade') ?? 'cinema' : 'natural', {
      sun: Math.asin((environment?.sunDirection ?? sunDirection.value).y) * (180 / Math.PI), time: environment?.timeOfDay ?? 12, night: this.#night(), wetness: wetness.value, snow: snow.value,
      rain: environment?.rain ?? 0, visibility: environment?.visibility ?? 40000,
    });
  }

  /** The game waits and so does the camera: the picture on the screen is still right. Drawing it 60 times a second would only heat the room. */
  #stands(now: number): boolean {
    const { time, services } = this.#ctx, { position: p, quaternion: q, fov } = this.camera, seen = this.#seen, turn = Math.abs(seen.q.dot(q));
    const same = seen.p.distanceToSquared(p) < 1e-10 && turn > 1 - 1e-9 && seen.fov === fov;
    seen.p.copy(p);
    seen.q.copy(q);
    seen.fov = fov;
    if (!time.paused || !same || this.#still || this.#resized || this.#chainStale || this.#gate.pending || this.#rehearsal.left || !this.settled || services.tryGet('photos')?.active || services.tryGet('loading')?.visible) return false;
    // Now and then all the same: tiles and shaders may have arrived.
    return now - this.#drawn < STANDS;
  }

  precompile(object: Object3D): Promise<void> {
    return this.#lost ? Promise.resolve() : this.#rehearsal.ask(object);
  }

  /** The picture as the player sees it, without the interface. */
  capture(): Promise<Blob> {
    // A canvas can only be read right after it was painted, also while the game waits.
    this.#drawn = -Infinity;
    this.render(0);
    return new Promise((done, fail) => this.canvas.toBlob((blob) => (blob ? done(blob) : fail(new Error('The picture is empty'))), 'image/png'));
  }

  dispose(): void {
    for (const off of this.#off) off();
    this.#observer.disconnect();
    this.#chain?.dispose();
    this.meter.dispose();
    this.#occluders?.dispose();
    this.#mirror.dispose();
    this.canvas.remove();
    this.renderer.dispose();
  }

  /** Pictures a second the player wants. More than 60 cost nobody sharpness. */
  get #wish(): number {
    const limit = this.#ctx.settings.get('fpsLimit') ?? '30';
    return limit === 'screen' ? 60 : Math.min(60, Number(limit));
  }

  /** Takes what is known for this card and this wish, or begins to look for it. */
  #follow(): void {
    const { gpu } = this, { level, max } = this.#governor, room = roomFor(this.#handheld ? 0 : 1000 / this.#wish);
    this.#calibration = this.#attempt = this.#fit = undefined;
    this.#changed = performance.now();
    if (this.#auto() && !this.#still && !gpu.software) {
      this.#fit = recall(gpu.name, this.#wish, max);
      if (this.#fit) this.#obey(this.#fit);
      else {
        this.#calibration = new Calibration(level, max, this.#clock.own ? { room, pixels: (l, s) => this.#pixels(l, s) } : undefined);
        this.#attempt = new Attempt(gpu.name, this.#wish, level);
        this.#lull = new Lull();
      }
    }
    PACE.measuring = !!this.#calibration;
    this.#resized = true;
  }

  #obey({ level, scale, ms }: Fit): void {
    this.#governor = new Governor(level, this.#governor.max, ms ? scale : undefined);
    this.#resized = true;
  }

  /** Pixels of the scene in this window. */
  #pixels(level: QualityLevel, scale: number): number {
    const { clientWidth: w, clientHeight: h } = this.#host;
    return w * h * pixelRatio(level, w, h, devicePixelRatio, this.#ctx.settings.get('renderScale') * scale, this.#handheld) ** 2;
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
    this.#changed = performance.now();
    this.#quality = presetFor(this.#level(), this.#ctx.settings.all(), this.#handheld);
    this.#chainStale = this.#resized = true;
    this.#governor.renew();
    this.#calm = 0;
    this.#ctx.events.emit('render:quality', { quality: this.#quality });
    this.#cover();
  }

  /** A new preset builds every shader anew. In the background, but the things of the city are missing until then, so nobody should see it. */
  #cover(): void {
    const loading = this.#ctx.services.tryGet('loading');
    if (!loading || loading.visible || this.#still) return;
    void loading.during(new Promise<void>((done) => {
      const look = (): void => void ((this.#calm >= CALM && !this.#calibration) || this.#lost || performance.now() - this.#changed > PATIENCE * 1000 ? done() : setTimeout(look, 50));
      setTimeout(look, 50);
    }), { title: FITTING });
  }

  #govern(now: number): void {
    const interval = now - this.#last;
    this.#last = now;
    if (this.#still || !this.#auto() || interval > 1e5) return;
    if (this.#calibration) return this.#calibrate(this.#calibration, interval);
    if (this.#rests()) return;
    const { gpuMs, triangles } = this.stats, [width, height] = this.sceneSize;
    const change = this.#governor.frame(interval, gpuMs, {
      goalMs: 1000 / PACE.target, cardMs: this.#clock.exact ? gpuMs : 0, work: (width * height + triangles * TRIANGLE) / 1e6,
      scene: Math.round(this.#night() * 2) * 2 + (globals.wetness.value > 0.3 ? 1 : 0), pressed: PACE.pressure === 'serious' || PACE.pressure === 'critical',
    });
    if (change === 'scale') this.#resized = true;
    if (change === 'better') {
      this.#ctx.log('render').info(`quality ${this.#governor.better} from the next start on`);
      keep(this.gpu.name, this.#wish, { level: this.#governor.better!, scale: 1, ms: 0 }, BELIEF);
    }
    if (change === 'level') {
      this.#ctx.log('render').info(`quality is now ${this.#governor.level}`);
      keep(this.gpu.name, this.#wish, { level: this.#governor.level, scale: 1, ms: 0 }, DOUBT);
      this.#applyQuality();
    }
  }

  /** The pictures come slowly on purpose, see `app/pace.ts`: that says nothing about the machine. */
  #rests(): boolean {
    const { time, services } = this.#ctx;
    return !services.tryGet('loading')?.visible && (time.paused || !document.hasFocus() || services.tryGet('menus')?.current === 'start');
  }

  /** Behind a loading screen: measures as soon as the streets around stand and all shaders are there. */
  #calibrate(c: Calibration, interval: number): void {
    const { services, log, time } = this.#ctx, world = services.tryGet('world'), { x, z } = this.camera.position, now = this.#last;
    // Whoever plays already must not be interrupted by a change of preset.
    const broken = this.#frame > 60 && !this.#gate.covered();
    const jobs = this.#clock.own ? undefined : services.tryGet('jobs')?.pending;
    this.#weighing = !broken && this.#calm >= CALM && (!world || world.isReady(x, z, CITY)) && (!jobs || this.#lull.here(jobs.worker + jobs.main, now));
    if (this.#weighing) this.#attempt!.begin();
    if (this.#weighing && c.frame(interval, this.stats.gpuMs, 1000 / PACE.target, this.#clock.full)) {
      this.#governor.level = c.level;
      this.#resized = true;
      if (c.level !== this.#quality.level) this.#applyQuality();
    }
    // A game that waits draws no shadow maps, but they belong to the price of a picture.
    if (this.#weighing && time.paused) this.scene.traverse((o) => void ((o as DirectionalLight).isDirectionalLight && o.castShadow && ((o as DirectionalLight).shadow.needsUpdate = true)));
    if (!c.done && !broken) return;
    const attempt = this.#attempt!;
    this.#calibration = this.#attempt = undefined;
    PACE.measuring = false;
    this.#clock.unload();
    const fit = { level: c.level, scale: broken ? 1 : c.scale, ms: broken ? 0 : c.ms };
    this.#obey(fit);
    if (broken) return attempt.breakOff();
    this.#fit = fit;
    attempt.end(fit);
    log('render').info(`quality ${fit.level} at ${Math.round(fit.scale * 100)} %, ${fit.ms ? `${fit.ms.toFixed(1)} ms per picture at full speed` : 'card without a clock'}, for ${this.#wish} pictures a second`);
  }

  #rebuild(): void {
    this.#chainStale = false;
    this.#rehearsal.again();
    this.#chain?.dispose();
    const { level, ambientOcclusion, bloom } = this.#quality;
    this.#chain = new PostChain(this.renderer, this.scene, this.camera, { level, ambientOcclusion, bloom, ...this.#effects, antialias: this.#antialias }, this.#motion, this.#movers, this.#added);
    this.#chain.scale = this.#sceneScale;
    this.meter.source = this.#chain.scenePass.renderTarget.texture;
  }

  get #antialias(): Effects['antialias'] {
    return this.#effects.antialias ?? this.#quality.antialias;
  }

  /** Without a graphics card the enlarging costs more than the scene. `?fsr` shows it anyway. */
  get #enlarges(): boolean {
    return this.#antialias !== 'none' && (!this.gpu.software || this.#ctx.params.has('fsr'));
  }

  #resize(): void {
    this.#resized = false;
    const width = Math.max(1, this.#host.clientWidth), height = Math.max(1, this.#host.clientHeight);
    const own = this.#auto() && !this.#still, found = this.#calibration?.scale, scale = this.#ctx.settings.get('renderScale') * (own ? found ?? this.#governor.scale : 1);
    const spare = own && (found ?? this.#governor.most) > 1, { level } = this.#quality, wanted = pixelRatio(level, width, height, devicePixelRatio, scale, this.#handheld);
    const canvas = this.#enlarges ? Math.max(wanted, canvasRatio(level, width, height, devicePixelRatio, this.#handheld, spare)) : wanted;
    // Nearly the same size: the few pixels more cost less than a pass that enlarges them.
    const scene = wanted > canvas * WHOLE ? canvas : wanted;
    // Another scale of the scene leaves the canvas alone: resizing it would make the picture blink.
    if (canvas !== this.renderer.getPixelRatio() || width !== this.size.width || height !== this.size.height) {
      this.renderer.setPixelRatio(canvas);
      this.renderer.setSize(width, height, false);
    }
    this.#sceneScale = scene / canvas;
    if (this.#chain) this.#chain.scale = this.#sceneScale;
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
    const AA = ['none', 'fxaa', 'traa'] as const;
    this.#off.push(
      debug.value('Render', 'backend', () => `${this.backend} ${this.gpu.name}`),
      debug.value('Render', 'quality', () => `${this.#quality.level}${this.#auto() ? ' (auto)' : ''}, ${renderer.domElement.width}×${renderer.domElement.height} from ${Math.round(this.#sceneScale * 100)} %`),
      debug.value('Render', 'pace', () => `${PACE.target.toFixed(1)} of ${PACE.hertz} Hz, ${this.heat}${PACE.battery ? `, battery ${Math.round(PACE.battery.level * 100)} %${PACE.battery.charging ? ' charging' : ''}` : ''}${PACE.pressure ? `, ${PACE.pressure}` : ''}`),
      debug.value('Render', 'draw calls', () => stats.drawCalls),
      debug.value('Render', 'triangles', () => `${(stats.triangles / 1e6).toFixed(2)} M`),
      debug.value('Render', 'CPU / GPU ms', () => `${stats.frameMs.toFixed(1)} / ${stats.gpuMs ? stats.gpuMs.toFixed(1) : '?'}`),
      debug.value('Render', 'shaders being built / rehearsed', () => `${this.compiling} / ${this.#rehearsal.left}`),
      debug.value('Render', 'GPU memory', () => `${Math.round(renderer.info.memory.total / 2 ** 20)} MB, ${renderer.info.memory.geometries} geometries, ${renderer.info.memory.textures} textures`),
      debug.value('Render', 'exposure', () => `${renderer.toneMappingExposure.toFixed(2)} (scene ${meter.measured.toFixed(3)})`),
      debug.action('Render', 'next quality', () => settings.set('quality', LEVELS[(LEVELS.indexOf(this.#quality.level) + 1) % LEVELS.length]!)),
      debug.action('Render', 'auto quality', () => settings.set('quality', 'auto')),
      debug.toggle('Render', 'ambient occlusion', flag('ambientOcclusion')),
      debug.toggle('Render', 'bloom', flag('bloom')),
      debug.toggle('Render', 'normal maps', { get: () => normalMaps.value > 0, set: (v) => void (normalMaps.value = v ? 1 : 0) }),
      debug.toggle('Render', 'motion blur', { get: () => this.#motion.on, set: (v) => (this.#motion.on = v) }),
      debug.value('Render', 'travel', () => this.#motion.state),
      debug.toggle('Render', 'grade', { get: () => this.#graded, set: (v) => (this.#graded = v) }),
      debug.toggle('Render', 'mirror', { get: () => this.#mirror.on, set: (v) => (this.#mirror.on = v) }),
      debug.value('Render', 'things in the mirror', () => `${this.#mirror.things.count} of ${this.#mirror.things.found}`),
      debug.slider('Render', 'antialias (none, edges, time)', {
        min: 0, max: 2, step: 1, get: () => AA.indexOf(this.#antialias as (typeof AA)[number]),
        set: (v) => {
          this.#effects.antialias = AA[v]!;
          this.#chainStale = true;
        },
      }),
      debug.value('Render', 'smoothing', () => this.#chain?.steady?.state ?? 'off'),
      debug.toggle('Render', 'automatic exposure', { get: () => meter.automatic, set: (v) => (meter.automatic = v) }),
      debug.slider('Render', 'exposure bias', { min: 0.25, max: 4, step: 0.05, get: () => meter.bias, set: (v) => (meter.bias = v) }),
    );
  }
}
