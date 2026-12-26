import { Vector3, type PerspectiveCamera, type Scene } from 'three/webgpu';
import type { GameContext, QualityPreset } from '@contracts';
import { globals } from '@kit/render/globals.ts';
import type { Air } from '../sky/air.ts';
import type { WeatherLook } from '../weather/looks.ts';
import { Feet } from './feet.ts';
import { LampMirrors } from './lamp-mirrors.ts';
import { Lightning } from './lightning.ts';
import { Precipitation } from './precipitation.ts';
import { Splashes } from './splashes.ts';

const DROPS = { low: 5000, medium: 9000, high: 14000, ultra: 20000 } as const;
const FLAKES = { low: 4000, medium: 7000, high: 11000, ultra: 16000 } as const;
const UP = new Vector3(0, 1, 0);
/** Seconds between two looks upwards for a roof, and how high it may be. */
const ROOF_EVERY = 0.2;
const ROOF_HEIGHT = 18;

/** Everything that falls or flashes. Knows whether the camera stands under a roof, a bridge or an awning. */
export class Effects {
  readonly #ctx: GameContext;
  readonly #rain: Precipitation;
  readonly #snow: Precipitation;
  readonly #splashes: Splashes;
  readonly #lightning: Lightning;
  readonly #feet: Feet;
  readonly #mirrors: LampMirrors;
  #wait = 0;
  #roof = 0;

  constructor(ctx: GameContext, scene: Scene, air: Air, level: QualityPreset['level']) {
    this.#ctx = ctx;
    this.#rain = new Precipitation('rain', DROPS[level], air, ctx.rng('rain'));
    this.#snow = new Precipitation('snow', FLAKES[level], air, ctx.rng('snow'));
    this.#splashes = new Splashes(air, ctx.rng('splashes'));
    this.#lightning = new Lightning(ctx, air, ctx.rng('lightning'));
    this.#feet = new Feet(ctx, scene);
    this.#mirrors = new LampMirrors(scene, air);
    scene.add(this.#rain.mesh, this.#snow.mesh, this.#splashes.mesh, this.#lightning.mesh);
  }

  update(dt: number, look: WeatherLook, wind: Vector3, camera: PerspectiveCamera): void {
    if (look.rain + look.snow > 0.01) this.#lookUp(dt, camera);
    this.#rain.update(dt, look.rain, wind, camera);
    this.#snow.update(dt, look.snow, wind, camera);
    this.#splashes.update(dt, look.rain, this.#roof > 0, camera, this.#ground);
    this.#feet.update(camera, this.#ground);
    this.#mirrors.update(globals.wetness.value * (1 - globals.snow.value), globals.night.value, camera, this.#ground);
    this.#lightning.update(dt, look.strikes, look.cloudBase, camera);
  }

  /** One strike in front of the camera, whatever the weather. */
  strike(look: WeatherLook, camera: PerspectiveCamera): void {
    this.#lightning.strike(look.cloudBase, camera, true);
  }

  readonly #ground = (x: number, z: number): number => this.#ctx.services.tryGet('world')?.surfaceHeight(x, z) ?? 0;

  /** The higher the roof, the wider the dry place below it. */
  #lookUp(dt: number, camera: PerspectiveCamera): void {
    if ((this.#wait -= dt) > 0) return;
    this.#wait = ROOF_EVERY;
    const hit = this.#ctx.services.tryGet('physics')?.raycast(camera.position, UP, ROOF_HEIGHT);
    this.#roof = hit ? Math.max(1.2, Math.min(9, hit.distance * 1.3)) : 0;
    this.#rain.dryRadius.value = this.#snow.dryRadius.value = this.#roof;
  }

  dispose(): void {
    for (const part of [this.#rain, this.#snow, this.#splashes, this.#lightning, this.#feet, this.#mirrors]) part.dispose();
  }
}
