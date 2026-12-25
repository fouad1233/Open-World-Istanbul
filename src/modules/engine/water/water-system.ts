import type { GameContext, Point3, RenderService, WaterService } from '@contracts';
import type { SeaMapData, ShoreInput } from '@contracts/ext/water.ts';
import { damp } from '@core/math/index.ts';
import { globals } from '@kit/render/globals.ts';
import { Horizon } from './horizon.ts';
import { Ponds } from './ponds.ts';
import { Ripples } from './ripples.ts';
import { SeaMap } from './sea-map.ts';
import { SeaMesh } from './sea-mesh.ts';
import { shoreTile, ShoreWindow } from './shore-window.ts';
import { Underwater } from './underwater.ts';
import { Wakes } from './wakes.ts';
import { ORIGIN_STEP, WaterUniforms, type WaterShared } from './water-shared.ts';
import { WaveBank } from './wave-bank.ts';
import { WaveNodes } from './wave-nodes.ts';

const TEXTURE_SIZE = 256;

/** Owns every part of the water and answers how high it stands. */
export class WaterSystem implements WaterService {
  static async create(ctx: GameContext, render: RenderService): Promise<WaterSystem> {
    const jobs = ctx.services.tryGet('jobs');
    const textures = jobs ? jobs.run('water/textures', { size: TEXTURE_SIZE }, { priority: 150 })
      : import('./textures.ts').then((m) => ({ ripples: m.rippleTexture(TEXTURE_SIZE), foam: m.foamTexture(TEXTURE_SIZE) }));
    return new WaterSystem(ctx, render, new Ripples(TEXTURE_SIZE, await textures));
  }

  readonly shared: WaterShared;
  readonly bank = new WaveBank();
  readonly #ctx: GameContext;
  readonly #render: RenderService;
  readonly #sea: SeaMesh;
  readonly #wakes: Wakes;
  readonly #underwater: Underwater;
  readonly #ponds: Ponds;
  readonly #off: Array<() => void> = [];
  /** Seconds the waves have run. */
  #time = 0;
  #rain = 0;
  /** Set by the debug panel or a test page; otherwise the wind of the weather counts. */
  windOverride: { x: number; z: number } | null = null;

  private constructor(ctx: GameContext, render: RenderService, ripples: Ripples) {
    this.#ctx = ctx;
    this.#render = render;
    const jobs = ctx.services.tryGet('jobs');
    const compute = (input: ShoreInput): Promise<Uint8Array<ArrayBuffer>> => jobs ? jobs.run('water/shore', input, { priority: 3 })
      : import('./shore-field.ts').then((m) => m.buildShoreField(input));
    this.shared = {
      uniforms: new WaterUniforms(), waves: new WaveNodes(this.bank), ripples, map: new SeaMap(), shore: new ShoreWindow(compute), horizon: new Horizon(),
      sky: ctx.services.tryGet('environment')?.skyColor?.bind(ctx.services.tryGet('environment')),
    };
    this.#sea = new SeaMesh(this.shared);
    this.#wakes = new Wakes(this.shared);
    this.#underwater = new Underwater(this.shared, render.renderer);
    this.#ponds = new Ponds(this.shared);
    render.scene.add(this.#sea.mesh, this.#wakes.mesh, this.#underwater.mesh);
  }

  /** Reads the coarse map of the whole city and starts to listen for detailed tiles. */
  async loadWorld(): Promise<void> {
    const world = this.#ctx.services.tryGet('world'), jobs = this.#ctx.services.tryGet('jobs');
    if (!world) return;
    const { heights, buildings: { xz, y, height } } = world.far, input = { heights, buildings: { xz, y, height } };
    this.setMap(await (jobs ? jobs.run('water/sea-map', input, { priority: 140 }) : import('./sea-grid.ts').then((m) => m.buildSeaMap(input.heights, input.buildings))));
  }

  /** Registers the tile layers; call in `init`. */
  addLayers(): void {
    const world = this.#ctx.services.tryGet('world');
    if (!world) return;
    this.#off.push(world.addLayer({
      id: 'water/shore', levels: ['near', 'mid'], order: 5,
      build: (tile) => {
        this.shared.shore.addTile(tile.key, shoreTile(tile.data));
        tile.onDispose(() => this.shared.shore.removeTile(tile.key));
      },
    }), world.addLayer({ id: 'water/ponds', levels: ['near', 'mid'], order: 6, build: (tile) => this.#ponds.build(tile) }));
  }

  setMap(data: SeaMapData): void {
    this.shared.map.set(data);
    this.shared.horizon.setCoast(data.coast);
  }

  heightAt(x: number, z: number): number {
    return this.bank.height(x, z, this.shared.map.exposureAt(x, z));
  }

  normalAt(x: number, z: number, out: Point3 = { x: 0, y: 1, z: 0 }): Point3 {
    return this.bank.normal(x, z, this.shared.map.exposureAt(x, z), out);
  }

  addWake(id: number, position: Point3, yaw: number, speed: number, width: number): void {
    this.#wakes.add(id, position, yaw, speed, width);
  }

  /** Moves waves, ripples and wakes on by `dt` seconds. */
  update(dt: number): void {
    this.#time += dt;
    const env = this.#ctx.services.tryGet('environment');
    const target = env ? env.rain ?? (env.weather === 'rain' || env.weather === 'storm' ? 1 : 0) : 0;
    this.#rain = dt > 0 ? damp(this.#rain, target, 1.5, dt) : target;
    const { x, z } = this.wind, origin = this.bank.origin;
    this.bank.update(this.#time, x, z, origin.x, origin.z);
    this.shared.ripples.update(dt, this.#time, x, z, origin.x, origin.z);
    this.#wakes.update(dt);
  }

  /** After the camera has moved: centres everything on it. */
  follow(): void {
    const { shared, bank } = this, { camera } = this.#render, { x, y, z } = camera.position, wind = this.wind;
    const ox = Math.round(x / ORIGIN_STEP) * ORIGIN_STEP, oz = Math.round(z / ORIGIN_STEP) * ORIGIN_STEP;
    if (ox !== bank.origin.x || oz !== bank.origin.z) {
      bank.update(this.#time, wind.x, wind.z, ox, oz);
      shared.ripples.update(0, this.#time, wind.x, wind.z, ox, oz);
    }
    shared.map.setOrigin(ox, oz);
    shared.shore.setOrigin(ox, oz);
    shared.shore.update(x, z);
    shared.waves.update(bank);
    const u = shared.uniforms;
    u.camera.value.set(x - ox, z - oz);
    u.cameraHeight.value = y;
    u.update(this.#time, wind.x, wind.z, this.#rain, bank);
    shared.horizon.update(x, z, globals.night.value);
    // In a tunnel under the sea the air is dry.
    const { services } = this.#ctx, me = services.tryGet('player')?.body, dry = me !== undefined && services.tryGet('physics')?.isUnderground(me) === true;
    const below = !dry && y < 3 && y > -80 && this.#isSea(x, z) && y < this.heightAt(x, z);
    u.under.value = below ? 1 : 0;
    this.#sea.update(ox, oz, y, camera.far);
    this.#wakes.follow(ox, oz);
    this.#underwater.update(camera, below, ox, oz);
  }

  get wind(): { x: number; z: number } {
    const w = globals.wind.value;
    return this.windOverride ?? { x: w.x, z: w.z };
  }

  /** Metres of significant wave height at a place. */
  waveHeightAt(x: number, z: number): number {
    return this.bank.heightIn(this.shared.map.exposureAt(x, z));
  }

  get stats(): { wakes: number } {
    return { wakes: this.#wakes.count };
  }

  #isSea(x: number, z: number): boolean {
    return this.#ctx.services.tryGet('world')?.isWater(x, z) ?? true;
  }

  dispose(): void {
    for (const off of this.#off) off();
    this.#sea.dispose();
    this.#wakes.dispose();
    this.#underwater.dispose();
    this.#ponds.dispose();
    const { ripples, map, shore, horizon } = this.shared;
    for (const part of [ripples, map, shore, horizon]) part.dispose();
  }
}
