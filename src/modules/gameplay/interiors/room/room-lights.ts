import { PointLight, type Group } from 'three/webgpu';
import type { LightHandle, LightService, Vec3 } from '@contracts';
import { globals } from '@kit/render/globals.ts';
import type { Frame } from './frame.ts';

export interface LampLook {
  color: string;
  /** Candela on the scale of the game: the sun is about 3. */
  intensity: number;
  range: number;
}

export interface Lamp {
  set(strength: number): void;
}

/** Light that a window lets in at noon, warmed by floor and walls. */
const DAYLIGHT = 5.5;

/**
 * Lamps of a room. They go through the `lights` service, which keeps the number of real lights constant; without it
 * the room brings its own.
 */
export class RoomLights {
  readonly #service: LightService | undefined;
  readonly #root: Group;
  readonly #frame: Frame;
  readonly #off: Array<() => void> = [];
  readonly #windows: Lamp[] = [];

  constructor(service: LightService | undefined, root: Group, frame: Frame) {
    this.#service = service;
    this.#root = root;
    this.#frame = frame;
  }

  add(at: Vec3, look: LampLook): Lamp {
    const strength = (light: Pick<LightHandle, 'intensity' | 'visible'>) => ({
      set: (k: number): void => {
        light.intensity = look.intensity * k;
        light.visible = k > 0.001;
      },
    });
    if (this.#service) {
      // Starts dark: the service draws its halo for the first intensity, and a halo belongs to a lamp in the street.
      const handle = this.#service.add({ position: this.#frame.toWorld(at), color: look.color, intensity: 0, range: look.range, when: 'always' });
      this.#off.push(() => handle.remove());
      return strength(handle);
    }
    const light = new PointLight(look.color, look.intensity, look.range);
    light.position.set(...at);
    this.#root.add(light);
    this.#off.push(() => light.dispose());
    return {
      // Hiding a light changes their number and with it every shader; a dark one costs little.
      set: (k) => void (light.intensity = look.intensity * k),
    };
  }

  /** Soft light just inside a window. */
  addWindow(at: Vec3): void {
    this.#windows.push(this.add(at, { color: '#ffeeda', intensity: DAYLIGHT, range: 9 }));
  }

  update(): void {
    // Overcast days are dimmer, but a room by the window never gets dark before dusk.
    const day = (1 - globals.night.value) * (0.55 + 0.45 * Math.min(1, globals.sunColor.value.r / 3));
    for (const w of this.#windows) w.set(day + 0.03);
  }

  dispose(): void {
    for (const off of this.#off) off();
  }
}
