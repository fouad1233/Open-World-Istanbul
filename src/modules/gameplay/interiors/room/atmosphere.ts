import type { Node, Scene } from 'three/webgpu';
import type { AudioService, EnvironmentService, RenderService, SoundHandle, Vec3 } from '@contracts';
import '@contracts/ext/environment.ts';
import { globals } from '@kit/render/globals.ts';
import { rainOnGlass } from '../view/room-glass.ts';

/** Everything of the room is closer; the city 600 m below is not. */
const FAR = 160;
/** Share of the sky light that reaches a room by reflection. Its windows add their own lamps. */
const INDOOR = 0.34, INDOOR_NIGHT = 0.5;

type Sky = Scene & { fogNode: Node | null };

/** Air, light and noise of the street give way to those of a room, and come back when the player leaves. */
export class Atmosphere {
  readonly #render: RenderService;
  readonly #environment: EnvironmentService | undefined;
  readonly #audio: AudioService | undefined;
  #before: { far: number; fog: Scene['fog']; fogNode: Node | null; intensity: number } | null = null;
  #rain: SoundHandle | null = null;
  #window: Vec3 = [0, 0, 0];

  constructor(render: RenderService, environment: EnvironmentService | undefined, audio: AudioService | undefined) {
    this.#render = render;
    this.#environment = environment;
    this.#audio = audio;
  }

  /** `window`: where the noise of the street comes in. */
  enter(window: Vec3): void {
    const { camera } = this.#render, scene = this.#render.scene as Sky;
    this.#window = window;
    if (this.#before) return;
    this.#before = { far: camera.far, fog: scene.fog, fogNode: scene.fogNode, intensity: scene.environmentIntensity };
    scene.fog = null;
    scene.fogNode = null;
    camera.far = FAR;
    camera.updateProjectionMatrix();
    this.#audio?.setBusVolume('ambience', 0.22);
  }

  /** After the environment has written its values of this frame. */
  update(): void {
    if (!this.#before) return;
    const { scene } = this.#render, rain = this.#environment?.rain ?? (this.#environment?.weather === 'rain' ? 1 : 0);
    scene.environmentIntensity = this.#before.intensity * (INDOOR + (INDOOR_NIGHT - INDOOR) * globals.night.value);
    // Carpets do not get wet and tables do not collect snow.
    globals.wetness.value = globals.snow.value = 0;
    rainOnGlass.value += (rain - rainOnGlass.value) * 0.02;
    if (rain > 0.05 && !this.#rain) this.#rain = this.#audio?.play('weather.rain-roof', { position: { x: this.#window[0], y: this.#window[1], z: this.#window[2] }, volume: 0.35, refDistance: 3 }) ?? null;
    if (rain <= 0.05 && this.#rain) this.#quiet();
    this.#rain?.setParam('intensity', rain);
  }

  leave(): void {
    const b = this.#before;
    if (!b) return;
    this.#before = null;
    const { camera } = this.#render, scene = this.#render.scene as Sky;
    scene.fog = b.fog;
    scene.fogNode = b.fogNode;
    scene.environmentIntensity = b.intensity;
    camera.far = b.far;
    camera.updateProjectionMatrix();
    this.#quiet();
    this.#audio?.setBusVolume('ambience', 1);
  }

  #quiet(): void {
    this.#rain?.stop(0.8);
    this.#rain = null;
  }
}
