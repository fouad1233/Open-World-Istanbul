import { Vector3, type Node, type PerspectiveCamera } from 'three/webgpu';
import { luminance, mix, vec3 } from 'three/tsl';
import type { AmbientVfxId } from '@contracts/ext/vfx.ts';
import type { GameContext, LightService, Point3, RenderService, VfxHandle, VfxId, VfxService } from '@contracts';
import { globals } from '@kit/render/globals.ts';
import { paintSheet } from './atlas/paint.ts';
import { Effects, type EffectOptions } from './effects/effects.ts';
import { Fireworks } from './effects/fireworks.ts';
import { GlowLights, LightProbe } from './effects/lamps.ts';
import { BURSTS, MOTES, ROAD_SPRAY, WAVE } from './effects/recipes.ts';
import { Spawner } from './effects/spawner.ts';
import { View } from './effects/view.ts';
import { coldness, moteRate, PARKS } from './effects/weather.ts';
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

/** All effects of the game in at most five draw calls. */
export class VfxSystem implements VfxService {
  readonly stats = { particles: 0, emitters: 0, cpuMs: 0, drawCalls: 0 };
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
  #gone = false;
  #shown = true;
  /** Pollen in front of the eye; made when first wanted. */
  #motes: VfxHandle | null = null;
  readonly #ahead: Point3 = { x: 0, y: 0, z: 0 };
  /** 0..1: how much of a breath of exhaust one can see. */
  #cold = 0;
  readonly #breaths = new Set<{ handle: VfxHandle; rate: number }>();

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
    render.scene.add(...this.#meshes, this.#skids.mesh, this.#decals.mesh);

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
  }

  burst(id: VfxId, position: Point3, opts?: EffectOptions): void {
    this.effects.burst(BURSTS[id], position, opts);
  }

  emitter(id: VfxId, position: Point3, opts?: { rate?: number; scale?: number; color?: string }): VfxHandle {
    // Water behind a wheel on land looks different from water thrown by a bow.
    if (id === 'spray' && this.#onLand(position)) return this.effects.emitter(ROAD_SPRAY, position, opts);
    const handle = this.effects.emitter(id, position, opts);
    // A rate up to 1 is an engine's breath, seen only in the cold; more is a jet.
    return id === 'exhaust' && (opts?.rate ?? 1) <= 1 ? this.#breath(handle, opts?.rate ?? 1) : handle;
  }

  ambient(id: AmbientVfxId, position: Point3, opts?: { rate?: number; scale?: number; color?: string }): VfxHandle {
    return this.effects.emitter(id, position, opts);
  }

  #onLand(p: Point3): boolean {
    const world = this.#ctx.services.tryGet('world');
    return !!world && (world.surfaceHeight(p.x, p.z, p.y + 0.5) > 0.5 || !world.isWater(p.x, p.z));
  }

  #breath(handle: VfxHandle, rate: number): VfxHandle {
    const breath = { handle, rate };
    this.#breaths.add(breath);
    handle.setRate(rate * this.#cold);
    return {
      move: (p) => handle.move(p),
      setRate: (r) => handle.setRate((breath.rate = r) * this.#cold),
      stop: () => {
        this.#breaths.delete(breath);
        handle.stop();
      },
    };
  }

  /** Cold air for exhaust, and pollen where a low sun stands behind it in a park. */
  #weather(): void {
    const environment = this.#ctx.services.tryGet('environment'), world = this.#ctx.services.tryGet('world');
    if (!environment) return;
    const cold = coldness(environment.date?.month ?? 5, environment.night, environment.snow);
    if (Math.abs(cold - this.#cold) > 0.02) {
      this.#cold = cold;
      for (const b of this.#breaths) b.handle.setRate(b.rate * cold);
    }
    if (!world) return;
    const { eye, forward } = this.view, at = this.#ahead;
    at.x = eye.x + forward.x * 5;
    at.z = eye.z + forward.z * 5;
    let rate = moteRate(environment.sunDirection, forward, environment.rain ?? 0, environment.snow, environment.visibility);
    if (rate > 0) {
      const ground = world.surfaceHeight(at.x, at.z, eye.y);
      at.y = Math.max(eye.y, ground + 1.2);
      if (eye.y - ground > 8 || !PARKS.has(world.groundAt(at.x, at.z).id)) rate = 0;
    } else at.y = eye.y;
    if (rate === 0 && !this.#motes) return;
    this.#motes ??= this.effects.emitter(MOTES, at, { rate });
    this.#motes.move(at);
    this.#motes.setRate(rate);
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
    if (!this.#shown) return;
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
    this.#probe.update(now);
    this.#weather();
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

  /** Off: nothing of the module is drawn or computed. */
  #show(on: boolean): void {
    this.#shown = on;
    if (on) {
      // The pools show themselves again; the marks only do so when one is added.
      this.#skids.mesh.visible = this.#skids.count > 0;
      this.#decals.mesh.visible = this.#decals.count > 0;
      return;
    }
    for (const m of [...this.#meshes, this.#skids.mesh, this.#decals.mesh]) m.visible = false;
    this.stats.drawCalls = 0;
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
      debug.toggle(group, 'particles', { get: () => this.#shown, set: (on) => this.#show(on) }),
      debug.value(group, 'live particles', () => stats.particles),
      debug.value(group, 'emitters', () => stats.emitters),
      debug.value(group, 'draw calls', () => stats.drawCalls),
      debug.value(group, 'ms per frame', () => stats.cpuMs.toFixed(2)),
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
