import type { AudioService, EnvironmentService, Point3, SoundHandle, WeatherId } from '@contracts';
import { clamp } from '@core/math/scalar.ts';
import type { PlayOptions } from '../mix/sound.ts';

const RAIN: Partial<Record<WeatherId, number>> = { rain: 0.65, storm: 1 };

/** Rain, wind and water around the head. Silent weather has no voice at all. */
export class WeatherVoices {
  readonly #audio: AudioService;
  readonly #loops = new Map<string, SoundHandle>();
  #rain = 0;
  /** The waves follow the shore found by `Surroundings` smoothly: a jumping source would change its pitch. */
  readonly #waves: Point3 = { x: 0, y: 0, z: 0 };

  constructor(audio: AudioService) {
    this.#audio = audio;
  }

  /** `roof`: a car roof over the head. `height`: metres above the ground. */
  update(dt: number, env: EnvironmentService | undefined, at: { roof: boolean; indoors: boolean; underWater: boolean; height: number; shore: Point3 | null }): void {
    this.#rain += ((env?.rain ?? RAIN[env?.weather ?? 'clear'] ?? 0) - this.#rain) * Math.min(1, dt * 0.4);
    const rain = this.#rain > 0.02 && !at.underWater ? this.#rain : 0;
    this.#set('weather.rain', rain * (at.roof ? 0.6 : 1), { inside: false });
    this.#set('weather.rain-roof', at.roof ? rain : 0, { inside: true });
    const w = env?.wind, speed = w ? Math.hypot(w.x, w.z) : 1.5;
    // Wind grows with the height above the roofs.
    const blow = clamp((speed * (1 + 0.5 * Math.log1p(Math.max(0, at.height) / 15)) - 1) / 14, 0, 1);
    this.#set('weather.wind', at.underWater || at.indoors ? 0 : Math.max(0.05, blow), { inside: false });
    this.#set('water.under', at.underWater ? 1 : 0, { inside: true });
    const shore = at.underWater || at.indoors ? null : at.shore, waves = this.#waves;
    if (shore) {
      const k = this.#loops.has('water.quay') ? Math.min(1, dt * 2) : 1;
      waves.x += (shore.x - waves.x) * k;
      waves.z += (shore.z - waves.z) * k;
    }
    this.#set('water.quay', shore ? 0.7 : 0, { position: waves });
    this.#loops.get('water.quay')?.setPosition(waves);
  }

  #set(id: string, intensity: number, opts: PlayOptions): void {
    let h = this.#loops.get(id);
    if (intensity <= 0) {
      h?.stop(0.4);
      this.#loops.delete(id);
      return;
    }
    if (!h) this.#loops.set(id, (h = this.#audio.play(id, opts)));
    h.setParam('intensity', Math.round(intensity * 50) / 50);
  }

  dispose(): void {
    for (const h of this.#loops.values()) h.stop(0.1);
    this.#loops.clear();
  }
}
