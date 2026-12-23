import { Color, Vector2, Vector3 } from 'three/webgpu';
import { clamp, smoothstep } from '@core';
import type { WeatherLook } from '../weather/looks.ts';
import type { Harmonics } from '../light/harmonics.ts';
import type { SkyState, Vector } from './astronomy.ts';
import { Atmosphere } from './atmosphere.ts';

/** Sunlight above the air in the units of the game: a white wall in the midday sun then has a radiance of about 1.2. */
const SUN_POWER = 5.4;
/** The eye gets used to the dark, but not completely: 1 = always equally bright, 0 = real differences. */
const ADAPTATION = 0.78;
const REFERENCE = 0.032;
const MAX_EXPOSURE = 14000;

const MOON_COLOR = [0.62, 0.78, 1.08] as const;
const NIGHT_SKY = [0.0024, 0.0045, 0.0112] as const;
/** Street lamps of a city of sixteen million on the haze above it. */
const CITY_GLOW = [0.056, 0.0355, 0.0205] as const;
const GROUND = [0.15, 0.142, 0.13] as const;

const DIRECTIONS = Array.from({ length: 64 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 64, r = Math.sqrt(1 - y * y), a = i * 2.399963;
  return { x: r * Math.cos(a), y, z: r * Math.sin(a) };
});

export interface SkyColors {
  /** Light of the sun or the moon on a surface that faces it. */
  key: Vector3;
  cloudKey: Vector3;
  cirrusKey: Vector3;
  cloudTop: Vector3;
  cloudBottom: Vector3;
  grey: Vector3;
  mist: Vector3;
  mistGlow: Vector3;
  sunDisc: Vector3;
  moonDisc: Vector3;
  moonGlow: Vector3;
  ground: Vector3;
}

/**
 * Turns the position of the sun and the weather into all the colours of the picture. The sky table is renewed in small
 * portions; when a new one is complete every colour is derived from it in one go, so nothing can drift apart.
 */
export class SkyLight {
  readonly atmosphere = new Atmosphere();
  readonly colors: SkyColors;
  /** Direction the shadows come from: the sun by day, the moon at night. */
  readonly keyDirection = new Vector3(0, 1, 0);
  readonly sunFlat = new Vector2(0, 1);
  night = 0;
  moonlit = 0;
  exposure = 1;
  #power = 1;
  #exposureNext = 1;

  constructor() {
    const v = (): Vector3 => new Vector3();
    this.colors = { key: v(), cloudKey: v(), cirrusKey: v(), cloudTop: v(), cloudBottom: v(), grey: v(), mist: v(), mistGlow: v(), sunDisc: v(), moonDisc: v(), moonGlow: v(), ground: v() };
  }

  /** Direction and night share; cheap, every frame. */
  aim(sky: SkyState): void {
    const { sun, moon } = sky;
    this.night = 1 - smoothstep(-0.13, 0.035, sun.y);
    const flat = Math.hypot(sun.x, sun.z) || 1;
    this.sunFlat.set(sun.x / flat, sun.z / flat);
    const bySun = sun.y > -0.055;
    const from = bySun ? sun : moon;
    // At the horizon shadows would become endless; the light stays a little above it.
    this.keyDirection.set(from.x, Math.max(from.y, 0.035), from.z).normalize();
    this.moonlit = bySun ? 0 : smoothstep(-0.07, -0.16, sun.y) * smoothstep(0.02, 0.2, moon.y) * sky.moonLit ** 1.4;
  }

  /** Starts a new table for this moment. */
  begin(sky: SkyState, look: WeatherLook, altitude: number): void {
    const { sun, moon } = sky;
    const bright = this.atmosphere.brightness(sun.y, look.haze);
    this.#exposureNext = clamp(Math.pow(REFERENCE / Math.max(bright, 1e-12), ADAPTATION), 0.5, MAX_EXPOSURE);
    this.#power = SUN_POWER * this.#exposureNext;
    const direct = [0, 0, 0];
    this.atmosphere.transmittance(20, sun.y, look.haze, direct);
    const c = this.colors;
    const night = 1 - smoothstep(-0.2, -0.02, sun.y), moonlight = smoothstep(0, 0.3, moon.y) * sky.moonLit * night;
    const lamps = night * (1 + look.cover * 0.5 + clamp(look.haze * 3000, 0, 0.6));
    const nightColor = [0, 0, 0], cityGlow = [0, 0, 0];
    for (let i = 0; i < 3; i++) {
      nightColor[i] = NIGHT_SKY[i]! * night + MOON_COLOR[i]! * 0.0055 * moonlight;
      cityGlow[i] = CITY_GLOW[i]! * lamps;
      // Everything the sun sends down, spread evenly by the clouds; at night the lamps light them from below.
      const down = this.#power * (direct[i]! * Math.max(0, sun.y) + Math.PI * bright * [0.86, 1, 1.12][i]!);
      const sheet = (0.33 * down * look.greyness * [0.97, 1, 1.035][i]!) / Math.PI + CITY_GLOW[i]! * night * 0.75 + nightColor[i]! * 0.3;
      c.grey.setComponent(i, sheet);
    }
    this.atmosphere.begin({
      sunY: sun.y, haze: look.haze, altitude, power: this.#power, overcast: look.overcast, overcastColor: c.grey.toArray(), nightColor, cityGlow,
    });
  }

  /** Derives all colours from the finished table. */
  finish(sky: SkyState, look: WeatherLook, light: Harmonics): void {
    const { sun, moon } = sky, c = this.colors, air = this.atmosphere, power = this.#power;
    this.exposure = this.#exposureNext;
    const t = [0, 0, 0], sample = [0, 0, 0];
    const set = (v: Vector3, value: (i: number) => number): void => void v.set(value(0), value(1), value(2));

    air.transmittance(20, sun.y, look.haze, t);
    const open = 1 - look.overcast * 0.97;
    const sunLight = t.map((x) => x * power * open);
    const moonLight = MOON_COLOR.map((x) => x * 0.34 * this.moonlit * open);
    set(c.key, (i) => (sun.y > -0.055 ? sunLight[i]! : moonLight[i]!));
    // By day the disc is only glare; near the horizon it is a red ball that one can look at.
    const strongest = Math.max(...t, 1e-9), disc = 7 + 75 * smoothstep(0.05, 0.3, sun.y);
    set(c.sunDisc, (i) => (t[i]! / strongest) * disc * smoothstep(-0.03, 0, sun.y) * (1 - look.overcast));

    const moonFar = MOON_COLOR.map((x) => x * 0.34 * smoothstep(-0.07, -0.16, sun.y) * smoothstep(-0.02, 0.15, moon.y) * sky.moonLit);
    air.transmittance(look.cloudBase + look.cloudDepth * 0.6, sun.y, look.haze, t);
    set(c.cloudKey, (i) => t[i]! * power + moonFar[i]! * 0.3);
    air.transmittance(8200, sun.y, look.haze, t);
    set(c.cirrusKey, (i) => t[i]! * power + moonFar[i]! * 0.3);

    // Averages over the sky: near the top, near the horizon, everywhere.
    const top = [0, 0, 0], low = [0, 0, 0];
    for (let k = 0; k < 8; k++) {
      const a = Math.cos(((k + 0.5) / 8) * Math.PI);
      air.sample(0.55, a, sample);
      for (let i = 0; i < 3; i++) top[i]! += sample[i]! / 8;
      air.sample(0.012, a, sample);
      for (let i = 0; i < 3; i++) low[i]! += sample[i]! / 8;
    }
    const down = [0, 1, 2].map((i) => c.key.getComponent(i) * this.keyDirection.y + Math.PI * (top[i]! * 0.7 + low[i]! * 0.3));
    set(c.ground, (i) => (GROUND[i]! * down[i]!) / Math.PI * (1 + look.snow));
    set(c.cloudTop, (i) => top[i]! * 0.85 + low[i]! * 0.25);
    set(c.cloudBottom, (i) => top[i]! * 0.35 + low[i]! * 0.22 + c.ground.getComponent(i) * 0.8 + CITY_GLOW[i]! * this.night * 0.42);

    // Thick fog is white by day and glows like a lampshade at night; thin rain curtains take the colour of the horizon.
    const thick = smoothstep(0.0012, 0.008, look.mist);
    set(c.mist, (i) => low[i]! * (1 - thick) + thick * ((down[i]! * 0.24) / Math.PI + low[i]! * 0.3 + CITY_GLOW[i]! * this.night * 1.3));
    set(c.mistGlow, (i) => c.key.getComponent(i) * 0.3 * (sun.y > -0.055 ? 1 : 0));
    air.transmittance(20, moon.y, look.haze, t);
    set(c.moonDisc, (i) => t[i]! * 1.9 * (0.25 + 0.75 * this.night) * (1 - look.overcast));
    set(c.moonGlow, (i) => t[i]! * 0.035 * this.night * sky.moonLit * (1 - look.overcast));

    this.#collect(sky.sun, look, low, light);
  }

  /** Light on matt surfaces from all sides. */
  #collect(sun: Vector, look: WeatherLook, low: number[], light: Harmonics): void {
    const c = this.colors, sample = [0, 0, 0], flat = this.sunFlat;
    light.clear();
    const heaps = look.cover * (1 - look.blanket) * 0.55;
    const cloud = [0, 1, 2].map((i) => c.cloudKey.getComponent(i) * 0.075 * (1 - look.overcast * 0.7) + c.cloudTop.getComponent(i) * 0.8);
    for (const d of DIRECTIONS) {
      if (d.y > 0) {
        const r = Math.hypot(d.x, d.z) || 1;
        this.atmosphere.sample(d.y, (d.x * flat.x + d.z * flat.y) / r, sample);
        const mist = Math.exp((-look.mist * look.mistHeight) / Math.max(d.y, 0.02)), w = heaps * smoothstep(0.03, 0.25, d.y);
        for (let i = 0; i < 3; i++) sample[i] = (sample[i]! * (1 - w) + cloud[i]! * w) * mist + c.mist.getComponent(i) * (1 - mist);
      } else for (let i = 0; i < 3; i++) sample[i] = c.ground.getComponent(i) * 0.9 + low[i]! * 0.05;
      light.add(d.x, d.y, d.z, sample, (4 * Math.PI) / DIRECTIONS.length);
    }
  }
}

/** Splits a radiance into the unit colour and strength that three's lights want. */
export function toLight(value: Vector3, color: Color): number {
  const strength = Math.max(value.x, value.y, value.z);
  if (strength > 0) color.setRGB(value.x / strength, value.y / strength, value.z / strength);
  return strength;
}
