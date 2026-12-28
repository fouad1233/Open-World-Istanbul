import { SpotLight, Vector3, type WebGPURenderer } from 'three/webgpu';
import { DynamicLighting } from 'three/addons/lighting/DynamicLighting.js';
import type { EnvironmentService, LightHandle, LightService, RenderService } from '@contracts';
import { LampClusters } from './clusters.ts';
import { Glow } from './glow.ts';
import { Lamp, type LampRequest } from './lamp.ts';
import { BestOf, distanceFade, falloff, lampReach, lampScore, type Eye } from './selection.ts';

/** All lamps are judged once in this many frames. */
const SWEEP = 4;
/** Extra real lights that finish fading out while their successors fade in. */
const SPARE = 6;
const FADE_SECONDS = 0.35;

interface Slot {
  light: SpotLight;
  lamp: Lamp | null;
  wanted: boolean;
  fade: number;
}

/** Metres in one frame that no vehicle moves. */
const JUMP = 40;

/**
 * Real lights live in a fixed pool. With three's clustered lighting a pixel only pays for the lamps that reach it, so
 * thirty lamps cost about as much as the two or three around the pixel; WebGL2 falls back to one shared light loop.
 */
export class LightSystem implements LightService {
  readonly #render: RenderService;
  readonly #lamps: Lamp[] = [];
  readonly #slots: Slot[] = [];
  readonly #falloff = { decay: 2, gain: 1 };
  readonly #glow: Glow;
  readonly #best: BestOf<Lamp>;
  readonly #eye: Eye = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: -1 };
  readonly #forward = new Vector3();
  readonly #moving = new Set<Lamp>();
  #cursor = 0;
  #part = 0;
  #always = 0;
  #night = -1;

  constructor(render: RenderService, environment: EnvironmentService | undefined) {
    this.#render = render;
    this.#best = new BestOf(render.quality.maxLights);
    const { renderer, scene } = render, pool = 32 + SPARE;
    (renderer as WebGPURenderer & { lighting: unknown }).lighting = render.backend === 'webgpu'
      // The last number is how many lamps one screen tile can hold: all of them, or tiles with more show hard square edges.
      ? new LampClusters(pool, 48, 20, Math.ceil(pool / 4) * 4)
      : new DynamicLighting({ maxDirectionalLights: 2, maxPointLights: 4, maxSpotLights: pool, maxHemisphereLights: 1 });
    this.#glow = new Glow(environment?.airTransmittance ? (p) => environment.airTransmittance!(p) : undefined);
    scene.add(this.#glow.mesh);
    for (let i = 0; i < pool; i++) {
      const light = new SpotLight('#ffffff', 0, 10, 1, 0.5, 2);
      light.visible = false;
      this.#slots.push({ light, lamp: null, wanted: false, fade: 0 });
      scene.add(light, light.target);
    }
  }

  get count(): number {
    return this.#lamps.length;
  }

  get active(): number {
    return this.#slots.reduce((n, s) => n + (s.lamp ? 1 : 0), 0);
  }

  set maxLights(n: number) {
    this.#best.size = Math.min(32, n);
    this.#best.clear();
  }

  add(request: LampRequest): LightHandle {
    const lamp = new Lamp(request, (l) => this.#remove(l));
    lamp.index = this.#lamps.length;
    this.#lamps.push(lamp);
    if (lamp.threshold === 0) this.#always++;
    this.#glow.write(lamp);
    return lamp;
  }

  #remove(lamp: Lamp): void {
    if (lamp.index < 0) return;
    if (lamp.slot >= 0) this.#release(this.#slots[lamp.slot]!);
    if (lamp.threshold === 0) this.#always--;
    // The last lamp takes the free place.
    const last = this.#lamps.pop()!;
    if (last !== lamp) {
      last.index = lamp.index;
      this.#lamps[last.index] = last;
      this.#glow.write(last);
    }
    lamp.index = -1;
    lamp.visible = false;
    this.#moving.delete(lamp);
  }

  update(dt: number, night: number): void {
    const { camera } = this.#render, eye = this.#eye;
    camera.getWorldDirection(this.#forward);
    // After a teleport or a jump of the clock there is nothing to fade from: every lamp shines at once.
    const jump = Math.abs(night - this.#night) > 0.2 || camera.position.distanceToSquared(eye) > JUMP * JUMP;
    this.#night = night;
    ({ x: eye.x, y: eye.y, z: eye.z } = camera.position);
    ({ x: eye.dx, y: eye.dy, z: eye.dz } = this.#forward);
    if (jump) {
      for (const slot of this.#slots) this.#release(slot);
      this.#best.clear();
      this.#part = this.#cursor = 0;
      for (let i = 0; i < SWEEP; i++) this.#sweep(night);
    } else this.#sweep(night);

    const step = jump ? 1 : dt / FADE_SECONDS;
    for (const slot of this.#slots) {
      const { lamp, light } = slot;
      if (!lamp) continue;
      slot.fade = slot.wanted ? Math.min(1, slot.fade + step) : slot.fade - step;
      if (slot.fade <= 0) {
        this.#release(slot);
        continue;
      }
      const reach = lampReach(lamp), { position: p } = lamp;
      const distance = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z);
      light.position.copy(p);
      light.color.copy(lamp.color);
      light.distance = lamp.range;
      const { decay, gain } = falloff(lamp.direction, lamp.range, this.#falloff);
      light.decay = decay;
      light.intensity = gain * lamp.intensity * lamp.burning(night) * slot.fade * distanceFade(distance, reach);
      if (lamp.direction) light.target.position.copy(p).add(lamp.direction);
    }

    for (const lamp of this.#moving) {
      if (lamp.shown.equals(lamp.position) && --lamp.moving <= 0) this.#moving.delete(lamp);
      else this.#glow.write(lamp);
    }
    this.#glow.count = this.#lamps.length;
    this.#glow.mesh.visible = this.#lamps.length > 0 && (night > 0.3 || this.#always > 0);
    this.#glow.upload();
  }

  /** Judges a part of the lamps; after the last part the winners get their lights. */
  #sweep(night: number): void {
    const lamps = this.#lamps, end = this.#part === SWEEP - 1 ? lamps.length : Math.min(lamps.length, this.#cursor + Math.ceil(lamps.length / SWEEP));
    for (; this.#cursor < end; this.#cursor++) {
      const lamp = lamps[this.#cursor]!;
      const score = lampScore(lamp, this.#eye, night);
      if (score > 0) this.#best.offer(lamp, score);
      if (!lamp.shown.equals(lamp.position)) {
        lamp.moving = 30;
        this.#moving.add(lamp);
      }
    }
    if (++this.#part < SWEEP) return;
    this.#part = this.#cursor = 0;
    for (const slot of this.#slots) slot.wanted = false;
    for (const lamp of this.#best.items) if (lamp.slot >= 0) this.#slots[lamp.slot]!.wanted = true;
    for (const lamp of this.#best.items) if (lamp.slot < 0 && lamp.index >= 0) this.#assign(lamp);
    this.#best.clear();
  }

  #assign(lamp: Lamp): void {
    const i = this.#slots.findIndex((s) => !s.lamp);
    if (i < 0) return;
    const slot = this.#slots[i]!, { light } = slot;
    slot.lamp = lamp;
    slot.wanted = true;
    slot.fade = 0;
    lamp.slot = i;
    light.visible = true;
    light.intensity = 0;
    if (lamp.direction) {
      light.angle = Math.min(1.5, lamp.angle);
      light.penumbra = 0.7;
    } else {
      // A cone of nearly the full circle is a point light; one kind of light keeps the shaders small.
      light.angle = Math.PI * 0.999;
      light.penumbra = 0.001;
      light.target.position.copy(lamp.position).y -= 1;
    }
  }

  #release(slot: Slot): void {
    if (slot.lamp) slot.lamp.slot = -1;
    slot.lamp = null;
    slot.wanted = false;
    slot.fade = 0;
    slot.light.visible = false;
    slot.light.intensity = 0;
  }

  dispose(): void {
    this.#glow.dispose();
    for (const { light } of this.#slots) {
      light.removeFromParent();
      light.target.removeFromParent();
      light.dispose();
    }
  }
}
