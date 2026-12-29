import { Vector2, Vector3, type Node } from 'three/webgpu';
import { Fn, vec4 } from 'three/tsl';
import type { EnvironmentService, GameContext, RenderService, WeatherId } from '@contracts';
import { globals } from '@kit/render/globals.ts';
import { Effects } from './effects/effects.ts';
import { LightShafts } from './effects/light-shafts.ts';
import { Harmonics } from './light/harmonics.ts';
import { Reflections } from './light/reflections.ts';
import { SunLight } from './light/sun-light.ts';
import { Air } from './sky/air.ts';
import { computeSky, emptySky, julianDays } from './sky/astronomy.ts';
import { cloudNoise, NOISE_SIZE } from './sky/cloud-noise.ts';
import { Clouds } from './sky/clouds.ts';
import { Dome } from './sky/dome.ts';
import { SkyLight } from './sky/sky-light.ts';
import { Stars } from './sky/stars.ts';
import { Weather } from './weather/weather.ts';

/** The first evening has a bright moon in the south-west after sunset. */
const START = { year: 2026, month: 5, day: 26 };
const START_HOUR = 10.5;
const CLOUD_MAP = { low: 512, medium: 768, high: 1024, ultra: 1536 } as const;
const CLOUD_STEPS = { low: 22, medium: 30, high: 40, ultra: 52 } as const;
/** Clouds cross the sky faster than the wind on the ground; the eye expects it when a day takes 48 minutes. */
const CLOUD_SPEED = 3.2;

/** Clock, weather and sky of the game; the only writer of `globals`. */
export class EnvironmentSystem implements EnvironmentService {
  timeScale = 0.5;
  readonly wind = new Vector3();
  readonly sunDirection = new Vector3(0, 1, 0);
  readonly moonDirection = new Vector3(0, -1, 0);

  readonly #ctx: GameContext;
  readonly #render: RenderService;
  readonly #weather: Weather;
  readonly #sky = emptySky();
  readonly #light = new SkyLight();
  readonly #harmonics = new Harmonics();
  readonly #air = new Air();
  readonly #clouds: Clouds;
  readonly #dome: Dome;
  readonly #stars: Stars;
  readonly #reflections: Reflections;
  readonly #sun: SunLight;
  readonly #effects: Effects;
  readonly #shafts: LightShafts;
  readonly #off: Array<() => void> = [];
  readonly #drift = new Vector2();
  readonly #slope = new Vector2();
  readonly #centre = new Vector2();
  #hours = START_HOUR;
  #day = 0;
  #date = { ...START };
  #startDays = 0;
  /** Milliseconds of the first game day at midnight. */
  #start = 0;
  #seconds = 0;
  #gust = 0;
  #lastHour = -1;
  /** Everything must be recomputed at once, not in portions. */
  #jump = true;
  #paintAll = true;

  constructor(ctx: GameContext, render: RenderService) {
    this.#ctx = ctx;
    this.#render = render;
    const { scene, camera, quality, renderer } = render;
    this.#setStart(START.year, START.month, START.day);
    this.#weather = new Weather('few-clouds', ctx.rng('weather'));
    this.#weather.onChange = (weather) => ctx.events.emit('env:weather', { weather });
    this.#weather.plan(START.month, START_HOUR);

    this.#clouds = new Clouds(CLOUD_MAP[quality.level], CLOUD_STEPS[quality.level]);
    this.#dome = new Dome(this.#air, this.#clouds, renderer.reversedDepthBuffer);
    this.#stars = new Stars(this.#air, this.#clouds, this.#dome, renderer.reversedDepthBuffer, ctx.rng('stars'));
    this.#reflections = new Reflections(this.#dome, this.#clouds, this.#air);
    this.#sun = new SunLight(scene, camera, renderer, (p) => this.#clouds.shadow(p) as Node<'float'>);
    this.#sun.configure(quality, ctx.settings.get('shadows'));

    this.#effects = new Effects(ctx, scene, this.#air, quality.level);

    this.#shafts = new LightShafts(render, this.#air, this.#sun, (p) => this.#clouds.shadow(p) as Node<'float'>);
    this.#shafts.configure(quality);

    scene.background = null;
    scene.fog = null;
    (scene as typeof scene & { fogNode: Node | null }).fogNode = this.#air.fog as unknown as Node;
    this.#reflections.attach(scene);
    scene.add(this.#dome.mesh, this.#stars.mesh);

    this.#off.push(
      ctx.events.on('render:quality', ({ quality: q }) => {
        this.#sun.configure(q, ctx.settings.get('shadows'));
        this.#shafts.configure(q);
      }),
      ctx.events.on('settings:changed', ({ key }) => {
        if (key === 'shadows') this.#sun.configure(render.quality, ctx.settings.get('shadows'));
      }),
    );
    this.#addDebug();
    this.update(0);
  }

  get timeOfDay(): number {
    return this.#hours;
  }

  get day(): number {
    return this.#day;
  }

  get weather(): WeatherId {
    return this.#weather.id;
  }

  get night(): number {
    return this.#light.night;
  }

  get wetness(): number {
    return this.#weather.wetness;
  }

  get snow(): number {
    return this.#weather.snow;
  }

  get autoWeather(): boolean {
    return this.#weather.auto;
  }

  set autoWeather(on: boolean) {
    this.#weather.auto = on;
  }

  get moonPhase(): number {
    return this.#sky.moonLit;
  }

  get date(): { year: number; month: number; day: number } {
    return this.#date;
  }

  get rain(): number {
    return this.#weather.look.rain;
  }

  get snowfall(): number {
    return this.#weather.look.snow;
  }

  get visibility(): number {
    return 3.9 / (this.#weather.look.haze + this.#weather.look.mist + 1.4e-5);
  }

  get forecast(): { weather: WeatherId; hours: number } {
    return { weather: this.#weather.next.weather, hours: this.#weather.hoursLeft };
  }

  setTime(hours: number): void {
    const next = ((hours % 24) + 24) % 24;
    if (Math.abs(next - this.#hours) > 0.05) this.#jump = this.#paintAll = true;
    this.#hours = next;
  }

  setDate(year: number, month: number, day: number): void {
    this.#setStart(year, month, day);
    this.#day = 0;
    this.#jump = this.#paintAll = true;
  }

  setWeather(id: WeatherId, seconds?: number): void {
    this.#weather.set(id, seconds);
    if (seconds !== undefined && seconds <= 0) this.#jump = this.#paintAll = true;
  }

  skyColor(direction: Node<'vec3'>): Node<'vec3'> {
    // Users ask outside of a shader function, where nothing can be assigned.
    return Fn(() => this.#dome.color(direction, false))() as unknown as Node<'vec3'>;
  }

  airTransmittance(position: Node<'vec3'>): Node<'vec3'> {
    const t = vec4(this.#air.transmittance(position) as Node<'vec4'>);
    return t.rgb.mul(t.a);
  }

  /** The noise of the clouds comes from a worker; without the job pool it is computed right here. */
  async load(): Promise<void> {
    const jobs = this.#ctx.services.tryGet('jobs');
    const data = await (jobs?.run('environment/cloud-noise', { size: NOISE_SIZE }, { priority: 140 }) ?? Promise.resolve(cloudNoise(NOISE_SIZE)));
    this.#clouds.setNoise(data);
    this.#paintAll = true;
  }

  update(dt: number): void {
    const hours = (dt * this.timeScale) / 60;
    this.#seconds += dt;
    this.#hours += hours;
    if (this.#hours >= 24) {
      this.#hours -= 24;
      this.#day++;
      this.#dateOf(this.#day);
    }
    const hour = Math.floor(this.#hours);
    if (hour !== this.#lastHour) {
      this.#lastHour = hour;
      this.#ctx.events.emit('env:hour', { hour, day: this.#day });
    }

    computeSky(this.#startDays + this.#day + this.#hours / 24, this.#sky);
    this.sunDirection.copy(this.#sky.sun);
    this.moonDirection.copy(this.#sky.moon);
    const weather = this.#weather, warmth = Math.max(0, this.#sky.sun.y) * (1 - weather.look.overcast);
    weather.update(dt, hours, warmth, this.#date.month, this.#hours);
    this.#blow(dt);

    const light = this.#light, { look } = weather, altitude = Math.max(2, this.#render.camera.position.y);
    light.aim(this.#sky);
    if (this.#jump) {
      light.begin(this.#sky, look, altitude);
      light.atmosphere.advance(Infinity);
      this.#finish();
      this.#sun.invalidate();
      this.#jump = false;
      this.#ctx.events.emit('env:jump', { timeOfDay: this.#hours, weather: this.weather });
    } else if (!light.atmosphere.busy) {
      if (this.timeScale !== 0 || weather.changing) light.begin(this.#sky, look, altitude);
    } else if (light.atmosphere.advance(this.timeScale > 5 ? 8 : 1)) this.#finish();

    this.#air.sun.value.copy(this.#sky.sun);
    this.#air.sunFlat.value.copy(light.sunFlat);
    this.#dome.moon.value.copy(this.#sky.moon);
    this.#air.haze.value = look.haze;
    this.#air.mist.value = look.mist;
    this.#air.mistHeight.value = look.mistHeight;
    this.#clouds.key.value.copy(light.keyDirection);
    this.#sun.set(light.keyDirection, light.colors.key);
    this.#stars.update(this.#sky.sidereal, this.#seconds, light.night ** 3 * (1 - look.overcast));

    globals.time.value = this.#seconds;
    globals.night.value = light.night;
    globals.wetness.value = weather.wetness;
    globals.snow.value = weather.snow;
    globals.sunDirection.value.copy(light.keyDirection);
    const { key } = light.colors;
    globals.sunColor.value.setRGB(key.x, key.y, key.z);
    globals.wind.value.set(this.wind.x, 0, this.wind.z, look.gust);
  }

  /** Pictures that other pictures need: clouds and reflections. Runs after the camera has moved. */
  paint(dt: number): void {
    this.#effects.update(dt, this.#weather.look, this.wind, this.#render.camera);
    const { renderer, camera } = this.#render, { look } = this.#weather, key = this.#light.keyDirection;
    this.#shafts.update(look, key, this.#light.colors.key, this.#light.night);
    this.#slope.set(key.x / key.y, key.z / key.y);
    this.#centre.set(camera.position.x, camera.position.z);
    this.#clouds.configure(look, look.haze, this.#drift, this.#seconds * 0.0011, camera.position.y);
    // A blanket already dims the sun as a whole; low light has no sharp cloud shadows.
    const strength = (1 - look.blanket) * 0.85 * Math.min(1, key.y * 4);
    this.#clouds.render(renderer, dt, this.#drift, this.#slope, strength, this.#centre, this.#paintAll);
    this.#reflections.render(renderer, dt, this.#paintAll, camera.position, this.#ctx.services.tryGet('world'));
    this.#paintAll = false;
  }

  #finish(): void {
    const light = this.#light, { colors } = light;
    light.finish(this.#sky, this.#weather.look, this.#harmonics);
    this.#air.upload(light.atmosphere);
    this.#air.mistColor.value.copy(colors.mist);
    this.#air.mistGlow.value.copy(colors.mistGlow);
    this.#dome.sunDisc.value.copy(colors.sunDisc);
    this.#dome.moonColor.value.copy(colors.moonDisc);
    this.#dome.moonGlow.value.copy(colors.moonGlow);
    this.#clouds.keyColor.value.copy(colors.cloudKey);
    this.#clouds.cirrusColor.value.copy(colors.cirrusKey);
    this.#clouds.topLight.value.copy(colors.cloudTop);
    this.#clouds.bottomLight.value.copy(colors.cloudBottom);
    this.#clouds.grey.value.copy(colors.grey);
    this.#reflections.ground.value.copy(colors.ground);
    this.#reflections.city.value.set(0.03, 0.02, 0.012).multiplyScalar(light.night);
    this.#reflections.setLight(this.#harmonics);
  }

  #blow(dt: number): void {
    const { look } = this.#weather, t = this.#seconds;
    // Two slow waves and one fast one: gusts come in groups.
    this.#gust = (Math.sin(t * 0.31) * 0.5 + Math.sin(t * 0.117 + 1.7) * 0.35 + Math.sin(t * 1.13 + 0.4) * 0.15) * look.gust;
    const speed = look.wind * (1 + this.#gust * 0.45), to = ((look.windTo + this.#gust * 14) * Math.PI) / 180;
    this.wind.set(Math.sin(to) * speed, 0, -Math.cos(to) * speed);
    const straight = (look.windTo * Math.PI) / 180, metres = Math.max(3, look.wind) * CLOUD_SPEED * dt;
    this.#drift.x += Math.sin(straight) * metres;
    this.#drift.y -= Math.cos(straight) * metres;
  }

  #setStart(year: number, month: number, day: number): void {
    this.#date = { year, month, day };
    this.#startDays = julianDays(year, month, day, 0);
    this.#start = Date.UTC(year, month - 1, day);
  }

  #dateOf(day: number): void {
    const d = new Date(this.#start + day * 86400000);
    this.#date = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate() };
  }

  #addDebug(): void {
    const { debug } = this.#ctx, group = 'Environment';
    const clock = (): string => `${String(Math.floor(this.#hours)).padStart(2, '0')}:${String(Math.floor((this.#hours % 1) * 60)).padStart(2, '0')}`;
    this.#off.push(
      debug.value(group, 'clock', () => `${clock()}  ${this.#date.day}.${this.#date.month}.${this.#date.year}`),
      debug.value(group, 'weather', () => `${this.weather} → ${this.#weather.next.weather} in ${this.#weather.hoursLeft.toFixed(1)} h`),
      debug.value(group, 'wetness / snow', () => `${this.wetness.toFixed(2)} / ${this.snow.toFixed(2)}`),
      debug.value(group, 'wind', () => `${this.wind.length().toFixed(1)} m/s`),
      debug.slider(group, 'time of day', { min: 0, max: 24, get: () => this.#hours, set: (v) => this.setTime(v) }),
      debug.slider(group, 'game minutes per second', { min: 0, max: 20, get: () => this.timeScale, set: (v) => (this.timeScale = v) }),
      debug.toggle(group, 'automatic weather', { get: () => this.autoWeather, set: (v) => (this.autoWeather = v) }),
      debug.toggle(group, 'light shafts', { get: () => this.#shafts.on, set: (v) => (this.#shafts.on = v) }),
      debug.toggle(group, 'soft shadows', { get: () => this.#sun.soft, set: (v) => (this.#sun.soft = v) }),
      debug.action(group, 'lightning', () => this.#effects.strike(this.#weather.look, this.#render.camera)),
      ...(['clear', 'few-clouds', 'overcast', 'rain', 'storm', 'fog', 'snow', 'lodos'] as const).map((id) => debug.action(group, `weather: ${id}`, () => this.setWeather(id, 6))),
    );
  }

  dispose(): void {
    for (const off of this.#off) off();
    const { scene } = this.#render;
    (scene as typeof scene & { fogNode: Node | null; environmentNode: Node | null }).fogNode = null;
    (scene as typeof scene & { environmentNode: Node | null }).environmentNode = null;
    this.#effects.dispose();
    this.#shafts.dispose();
    this.#sun.dispose();
    this.#stars.dispose();
    this.#dome.dispose();
    this.#reflections.dispose();
    this.#clouds.dispose();
    this.#air.dispose();
  }
}
