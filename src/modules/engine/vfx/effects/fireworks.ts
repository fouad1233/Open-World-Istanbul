import type { AudioService, Point3, Rng } from '@contracts';
import type { StyleId } from '../particles/styles.ts';
import type { GlowLights } from './lamps.ts';
import type { Glow, Layer } from './recipes.ts';
import type { Birth, Spawner } from './spawner.ts';

/** Metres that a show rises above the water. */
const HEIGHT: readonly [number, number] = [95, 190];
const CLIMB_SPEED: readonly [number, number] = [52, 78];
const COLORS = ['#ff3b30', '#ffd23f', '#36c5ff', '#3ddc84', '#ff6ec7', '#ffffff', '#b28dff', '#ff9f1c'] as const;
/** Sky lit up by a shell. */
const FLASH: Glow = { color: '#ffe6c8', intensity: 160000, range: 420, seconds: 0.9, flicker: 0, above: 0 };
/** Rockets in the air at the same time. */
const SHELLS = 24;

interface Shell {
  active: boolean;
  time: number;
  position: Point3;
}

export interface Show {
  position: Point3;
  colors: readonly string[];
  start: number;
  end: number;
  next: number;
}

/** Rockets, shells and the rhythm of a show. A shell is written completely at launch: its stars are simply born later. */
export class Fireworks {
  readonly #spawner: Spawner;
  readonly #glow: GlowLights;
  readonly #audio: () => AudioService | undefined;
  readonly #rng: Rng;
  readonly #shows: Show[] = [];
  readonly #shells: Shell[] = Array.from({ length: SHELLS }, () => ({ active: false, time: 0, position: { x: 0, y: 0, z: 0 } }));
  readonly #birth: Birth = { position: { x: 0, y: 0, z: 0 }, direction: { x: 0, y: 1, z: 0 }, scale: 1, color: undefined, ground: -1e6, time: 0, detail: 1, lamps: { x: 0.09, y: 0.075, z: 0.07 }, sun: 0 };
  readonly #speed: Point3 = { x: 0, y: 0, z: 0 };

  constructor(spawner: Spawner, glow: GlowLights, audio: () => AudioService | undefined, rng: Rng) {
    this.#spawner = spawner;
    this.#glow = glow;
    this.#audio = audio;
    this.#rng = rng;
  }

  get running(): boolean {
    return this.#shows.length > 0;
  }

  clear(): void {
    this.#shows.length = 0;
    for (const s of this.#shells) s.active = false;
  }

  start(position: Point3, seconds: number, colors: readonly string[] | undefined, now: number): void {
    this.#shows.push({ position: { x: position.x, y: position.y, z: position.z }, colors: colors?.length ? colors : COLORS, start: now, end: now + seconds, next: now });
  }

  update(now: number): void {
    for (const s of this.#shells) {
      if (!s.active || now < s.time) continue;
      s.active = false;
      this.#glow.light(FLASH, s.position, 1, now);
      this.#audio()?.play('weather.thunder', { position: s.position, volume: 0.55, rate: this.#rng.range(1.5, 2) });
    }
    for (let i = this.#shows.length - 1; i >= 0; i--) {
      const show = this.#shows[i]!;
      if (now > show.end) this.#shows.splice(i, 1);
      else if (now >= show.next) {
        const share = (now - show.start) / (show.end - show.start), finale = share > 0.82;
        const salvo = finale ? 2 : this.#rng.chance(0.25) ? 2 : 1;
        for (let k = 0; k < salvo; k++) this.launch(show, now + k * 0.12);
        show.next = now + (finale ? this.#rng.range(0.35, 0.65) : this.#rng.range(0.7, 1.8) * (1.3 - share * 0.6));
      }
    }
  }

  launch(show: Pick<Show, 'position' | 'colors'>, now: number): void {
    const r = this.#rng, b = this.#birth, v = this.#speed, shell = this.#shells.find((s) => !s.active);
    if (!shell) return;
    const speed = r.range(...CLIMB_SPEED), climb = r.range(...HEIGHT) / speed;
    b.position.x = show.position.x + r.range(-35, 35);
    b.position.y = show.position.y;
    b.position.z = show.position.z + r.range(-35, 35);
    b.time = now;
    v.x = r.range(-7, 7);
    v.y = speed;
    v.z = r.range(-7, 7);
    this.#spawner.trail('rocket', TRAIL, b, v, climb, 0.8, 45);

    b.position.x += v.x * climb;
    b.position.y += v.y * climb;
    b.position.z += v.z * climb;
    b.time = now + climb;
    shell.active = true;
    shell.time = b.time;
    shell.position.x = b.position.x;
    shell.position.y = b.position.y;
    shell.position.z = b.position.z;
    b.color = r.pick(show.colors);
    b.scale = r.range(0.8, 1.35);
    this.#spawner.spawn(BURST_FLASH, b, 1);
    const kind = r.weighted({ peony: 4, ring: 1.5, willow: 1.6, double: 2.2, crackle: 1.6 });
    if (kind === 'peony') this.#ball('shell', b, 240, 68, 2.9);
    if (kind === 'crackle') {
      this.#ball('shell', b, 90, 55, 1.6);
      this.#spawner.spawn(CRACKLE, b, 90);
    }
    if (kind === 'willow') this.#ball('willow', b, 170, 50, 4.4);
    if (kind === 'ring') {
      this.#ball('shell', b, 60, 30, 2);
      b.color = r.pick(show.colors);
      this.#ring(b, 70, 66, 2.4);
    }
    if (kind === 'double') {
      this.#ball('shell', b, 170, 72, 2.8);
      b.color = r.pick(show.colors);
      this.#ball('shell', b, 90, 36, 2.4);
    }
    this.#spawner.spawn(SMOKE, b, 6);
  }

  /** Stars on a sphere, all nearly equally fast: that is what makes it round. */
  #ball(style: StyleId, birth: Birth, count: number, speed: number, life: number): void {
    this.#spawner.spawn({ style, count, life: [life * 0.8, life * 1.1], size: [0.8, 1.15], speed: [speed * 0.92, speed], spread: 1, tinted: true }, birth, count);
  }

  #ring(birth: Birth, count: number, speed: number, life: number): void {
    this.#spawner.spawn({ style: 'shell', count, life: [life * 0.9, life], size: [1, 1.2], speed: [speed * 0.98, speed], spread: 0.03, ring: true, tinted: true }, birth, count);
  }
}

const TRAIL: Layer = { style: 'trail', count: 1, life: [0.5, 1.1], size: [0.8, 1.3], speed: [0, 1.6], spread: 0 };
const BURST_FLASH: Layer = { style: 'flash', count: 1, life: [0.18, 0.2], size: [22, 26], speed: [0, 0], spread: 0 };
const CRACKLE: Layer = { style: 'crackle', count: 1, life: [0.1, 0.3], size: [0.7, 1.2], speed: [6, 34], spread: 1, radius: 26, delay: [1.1, 2.3] };
const SMOKE: Layer = { style: 'smoke', count: 1, life: [6, 9], size: [6, 9], speed: [1, 6], spread: 1, radius: 8, delay: [0.1, 0.4] };
