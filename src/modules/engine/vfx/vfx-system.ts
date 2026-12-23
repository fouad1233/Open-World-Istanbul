import { Vector3, type Mesh, type Node, type PerspectiveCamera } from 'three/webgpu';
import { luminance, mix, vec3 } from 'three/tsl';
import type { AmbientVfxId } from '@contracts/ext/vfx.ts';
import type { GameContext, LightService, Point3, RenderService, VfxHandle, VfxId, VfxService } from '@contracts';
import { globals } from '@kit/render/globals.ts';
import { paintSheet } from './atlas/paint.ts';
import { Effects, type EffectOptions } from './effects/effects.ts';
import { Fireworks } from './effects/fireworks.ts';
import { GlowLights, LightProbe } from './effects/lamps.ts';
import { BURSTS, WAVE } from './effects/recipes.ts';
import { Spawner } from './effects/spawner.ts';
import { View } from './effects/view.ts';
import { Decals, type DecalKind } from './marks/decals.ts';
import { Skids } from './marks/skids.ts';
import { chunkMaterial } from './particles/chunk-material.ts';
import { ParticleMesh } from './particles/particle-mesh.ts';
import { RingPool, SortedPool } from './particles/pools.ts';
import { Shading } from './particles/shading.ts';
import { SpriteMaterial } from './particles/sprite-material.ts';

/** 20 000 particles together. */
const CAPACITY = { soft: 7000, streak: 9500, chunk: 3500 } as const;
const DECALS = 256;
const SKID_SEGMENTS = 3000;
const LIGHTS = 8;
const CELL_SIZE = 256;
/** Frames between two pipelines. */
const WARM_GAP = 6;

/** All effects of the game in at most five draw calls. */
export class VfxSystem implements VfxService {
  readonly stats = { particles: 0, emitters: 0, cpuMs: 0, drawCalls: 0, warmUpMs: 0 };
  readonly effects: Effects;
  readonly fireworksShow: Fireworks;
  readonly view = new View();
  readonly #ctx: GameContext;
  readonly #camera: PerspectiveCamera;
  readonly #shading: Shading;
  readonly #meshes: readonly ParticleMesh[];
  readonly #spawner: Spawner;
  readonly #probe: LightProbe;
  readonly #glow: GlowLights;
  readonly #decals: Decals;
  readonly #skids: Skids;
  readonly #sun = new Vector3(0, 1, 0);
  readonly #normal: Point3 = { x: 0, y: 1, z: 0 };
  readonly #off: Array<() => void> = [];
  /** Seconds on the clock when the shader time was 0: keeps the numbers in the shaders small and exact. */
  #epoch = 0;
  /** Meshes whose pipelines are not built yet. */
  readonly #cold: Mesh[];
  #compiling = false;
  #nextWarm = 0;
  #loaded = false;
  #gone = false;

  constructor(ctx: GameContext, render: RenderService) {
    this.#ctx = ctx;
    this.#camera = render.camera;
    this.#shading = new Shading(render.renderer.reversedDepthBuffer);
    const { services } = ctx, environment = services.tryGet('environment'), shading = this.#shading, rng = ctx.rng('vfx');
    if (environment?.airTransmittance) shading.transmittance = (p) => environment.airTransmittance!(p);
    if (environment?.skyColor) {
      // Three directions stand for the whole upper half of the sky; low above the horizon lies the glow of the city at night.
      const from = (x: number, y: number, z: number): Node<'vec3'> => environment.skyColor!(vec3(x, y, z) as unknown as Node<'vec3'>);
      shading.skyLight = () => {
        const sky = from(0.25, 0.95, 0.18).mul(0.4).add(from(-0.75, 0.45, -0.48).mul(0.3)).add(from(0.7, 0.08, -0.71).mul(0.3)).toConst();
        // Clouds and walls whiten the light of the clear sky; without them smoke turns ink blue after dusk.
        return mix(sky, vec3(luminance(sky)), 0.45) as unknown as Node<'vec3'>;
      };
    }

    const pools = { soft: new SortedPool(CAPACITY.soft, shading.table), streak: new RingPool(CAPACITY.streak), chunk: new RingPool(CAPACITY.chunk) };
    this.#meshes = [
      new ParticleMesh('vfx chunks', pools.chunk, chunkMaterial(shading), 'box', 0),
      new ParticleMesh('vfx smoke', pools.soft, new SpriteMaterial(shading, 'soft'), 'quad', 20),
      new ParticleMesh('vfx streaks', pools.streak, new SpriteMaterial(shading, 'streak'), 'quad', 21),
    ];
    this.#meshes[0]!.receiveShadow = true;
    this.#spawner = new Spawner(pools, shading.table, rng);
    this.#probe = new LightProbe(render.scene, () => services.tryGet('physics'));
    this.#glow = new GlowLights(services.tryGet('lights') as LightService | undefined, LIGHTS);
    this.#decals = new Decals(shading, DECALS, () => rng.next());
    this.#skids = new Skids(shading, SKID_SEGMENTS);
    this.#cold = [this.#meshes[1]!, this.#meshes[2]!, this.#skids.mesh, this.#decals.mesh, this.#meshes[0]!];
    render.scene.add(...this.#cold);

    this.effects = new Effects({
      spawner: this.#spawner, view: this.view, probe: this.#probe, glow: this.#glow, sun: this.#sun, random: () => rng.next(),
      ground: (x, y, z) => this.groundBelow(x, y, z),
    });
    this.effects.onMark = (kind, at, size) => this.#mark(kind, at, size);
    this.fireworksShow = new Fireworks(this.#spawner, this.#glow, () => services.tryGet('audio'), rng.fork('fireworks'));
    this.effects.detail = detailFor(render.quality.density);
    this.#off.push(ctx.events.on('render:quality', ({ quality }) => (this.effects.detail = detailFor(quality.density))));
    this.#addDebug();
  }

  /** Resolves when the sprite sheet has arrived from its worker. Until then effects are invisible. */
  async prepare(): Promise<void> {
    const jobs = this.#ctx.services.tryGet('jobs');
    const sheet = jobs ? await jobs.run('vfx/atlas', { cell: CELL_SIZE }, { priority: 5 }) : paintSheet(CELL_SIZE);
    if (this.#gone) return;
    this.#shading.load(sheet);
    this.#loaded = true;
  }

  /**
   * Builds one pipeline every few frames, so that the first explosion finds them. Building takes up to 0.2 s of main thread
   * each: this runs behind the last seconds of the loading screen. An effect that comes earlier builds its own.
   */
  #warmUp(): void {
    if (!this.#loaded || this.#compiling || !this.#cold.length || this.#ctx.time.frame < this.#nextWarm) return;
    const mesh = this.#cold.shift()!;
    this.#compiling = true;
    const started = performance.now(), built = this.#ctx.services.get('render').precompile(mesh);
    this.stats.warmUpMs += performance.now() - started;
    built.catch((error: unknown) => this.#ctx.log('vfx').warn(`${mesh.name}: precompile failed`, error)).finally(() => {
      this.#compiling = false;
      this.#nextWarm = this.#ctx.time.frame + WARM_GAP;
    });
  }

  burst(id: VfxId, position: Point3, opts?: EffectOptions): void {
    this.effects.burst(BURSTS[id], position, opts);
  }

  emitter(id: VfxId, position: Point3, opts?: { rate?: number; scale?: number; color?: string }): VfxHandle {
    return this.effects.emitter(id, position, opts);
  }

  ambient(id: AmbientVfxId, position: Point3, opts?: { rate?: number; scale?: number; color?: string }): VfxHandle {
    return this.effects.emitter(id, position, opts);
  }

  /** A wave breaks against a quay. */
  wave(position: Point3, direction: Point3, scale: number): void {
    this.effects.burst(WAVE, position, { direction, scale });
  }

  fireworks(position: Point3, opts: { seconds?: number; colors?: readonly string[] } = {}): void {
    this.fireworksShow.start(position, opts.seconds ?? 60, opts.colors, this.#now);
  }

  skid(id: number, position: Point3, width: number, strength: number): void {
    if (this.view.distance(position) < 220) this.#skids.add(id, position, width, strength, this.#now);
  }

  decal(kind: DecalKind, position: Point3, normal: Point3, size?: number): void {
    if (this.view.distance(position) < 150) this.#decals.add(kind, position, normal, size, this.#now);
  }

  /** Height of the street, a bridge deck or the sea below a point. */
  groundBelow(x: number, y: number, z: number): number {
    const world = this.#ctx.services.tryGet('world');
    if (!world) return 0;
    const h = world.surfaceHeight(x, z, y + 0.5);
    return h > -0.5 || !world.isWater(x, z) ? h : this.#ctx.services.tryGet('water')?.heightAt(x, z) ?? 0;
  }

  get #now(): number {
    return this.#ctx.time.elapsed - this.#epoch;
  }

  update(dt: number): void {
    const started = performance.now(), shading = this.#shading;
    if (this.#ctx.time.elapsed - this.#epoch > 7200 && this.stats.particles === 0 && !this.fireworksShow.running) this.clear();
    const now = this.#now, { night, sunDirection, sunColor, wind } = globals;
    shading.now.value = now;
    this.#sun.copy(sunDirection.value);
    shading.sunDirection.value.copy(this.#sun);
    const s = 1 / Math.PI;
    shading.sun.value.set(sunColor.value.r * s, sunColor.value.g * s, sunColor.value.b * s);
    // Three.js light units reach the surface as irradiance; the sun of the standard light is not written into the globals.
    if (!this.#ctx.services.has('environment')) shading.sun.value.multiplyScalar(3.2 * (1 - night.value));
    shading.pixel.value = (2 * Math.tan((this.#camera.fov * Math.PI) / 360)) / Math.max(this.#ctx.services.get('render').size.height, 1);
    this.#spawner.wind.x = wind.value.x;
    this.#spawner.wind.z = wind.value.z;

    this.view.update(this.#camera);
    this.#warmUp();
    this.#probe.update(now);
    this.effects.update(now, dt);
    this.fireworksShow.update(now);
    const { stats } = this;
    stats.particles = 0;
    stats.drawCalls = (this.#decals.count ? 1 : 0) + (this.#skids.count ? 1 : 0);
    for (const m of this.#meshes) {
      m.pool.update(now, this.view.eye, this.view.forward);
      m.refresh();
      stats.particles += m.pool.live;
      if (m.visible) stats.drawCalls++;
    }
    stats.emitters = this.effects.emitters;
    stats.cpuMs += (performance.now() - started - stats.cpuMs) * 0.05;
  }

  /** Removes all particles and marks; emitters go on. */
  clear(): void {
    for (const m of this.#meshes) m.pool.clear();
    this.#decals.clear();
    this.#skids.clear();
    this.effects.clear();
    this.fireworksShow.clear();
    this.#epoch = this.#ctx.time.elapsed;
  }

  dispose(): void {
    this.#gone = true;
    for (const off of this.#off) off();
    for (const m of this.#meshes) {
      m.removeFromParent();
      m.free();
    }
    this.#decals.dispose();
    this.#skids.dispose();
    this.#glow.dispose();
    this.#shading.dispose();
  }

  #mark(kind: 'scorch' | 'blood', at: Point3, size: number): void {
    const world = this.#ctx.services.tryGet('world'), y = this.groundBelow(at.x, at.y, at.z);
    if (at.y - y > size * 0.6 || world?.isWater(at.x, at.z)) return;
    this.#normal.x = this.#normal.z = 0;
    this.#normal.y = 1;
    this.#decals.add(kind, { x: at.x, y, z: at.z }, world?.groundNormal(at.x, at.z, this.#normal) ?? this.#normal, size, this.#now);
  }

  #addDebug(): void {
    const { debug } = this.#ctx, group = 'Effects', { stats } = this;
    const ahead = (metres: number): Point3 => {
      const { eye, forward } = this.view, x = eye.x + forward.x * metres, z = eye.z + forward.z * metres;
      return { x, y: this.groundBelow(x, eye.y, z), z };
    };
    this.#off.push(
      debug.value(group, 'particles', () => stats.particles),
      debug.value(group, 'emitters', () => stats.emitters),
      debug.value(group, 'draw calls', () => stats.drawCalls),
      debug.value(group, 'ms per frame', () => stats.cpuMs.toFixed(2)),
      debug.value(group, 'warm-up ms, meshes left', () => `${stats.warmUpMs.toFixed(0)}, ${this.#cold.length}`),
      debug.value(group, 'decals / skid segments', () => `${this.#decals.count} / ${this.#skids.count}`),
      debug.action(group, 'fireworks', () => this.fireworks(ahead(260), { seconds: 60 })),
      debug.action(group, 'explosion', () => this.burst('explosion', ahead(18))),
      debug.action(group, 'confetti', () => this.burst('confetti', ahead(5))),
      debug.action(group, 'clear', () => this.clear()),
    );
  }
}

function detailFor(density: number): number {
  return Math.min(1, 0.35 + 0.65 * density);
}
