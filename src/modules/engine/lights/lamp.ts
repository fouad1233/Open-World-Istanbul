import { Color, Vector3 } from 'three/webgpu';
import type { LightHandle, LightService, Vec3 } from '@contracts';
import { hash2 } from '@core';

export type LampRequest = Parameters<LightService['add']>[0];

/** One registered lamp. The owner moves and dims it through `LightHandle`; everything else is bookkeeping. */
export class Lamp implements LightHandle {
  readonly position: Vector3;
  readonly color: Color;
  intensity: number;
  range: number;
  visible = true;
  /** Direction of a spot light, `null` for a lamp that shines everywhere. */
  readonly direction: Vector3 | null;
  readonly angle: number;
  /** `night` at which it switches on; 0 = always on. Every lamp has its own, so a street lights up lamp by lamp. */
  readonly threshold: number;
  /** Place in the list of all lamps and in the glow buffer. */
  index = -1;
  /** Real light that shows it, -1 = none. */
  slot = -1;
  /** Position the glow buffer knows. */
  readonly shown = new Vector3(NaN, 0, 0);
  /** Frames for which the lamp still counts as moving. */
  moving = 0;
  readonly #remove: (lamp: Lamp) => void;

  constructor(request: LampRequest, remove: (lamp: Lamp) => void) {
    this.position = new Vector3(...request.position);
    this.color = new Color(request.color);
    this.intensity = request.intensity;
    this.range = request.range;
    this.direction = request.direction ? new Vector3(...(request.direction as Vec3)).normalize() : null;
    this.angle = request.angle ?? 1;
    this.threshold = request.when === 'always' ? 0 : 0.34 + 0.22 * hash2(Math.round(this.position.x * 3), Math.round(this.position.z * 3), 5);
    this.#remove = remove;
  }

  /** 0..1 share of its light that it gives at this darkness. */
  burning(night: number): number {
    if (!this.visible) return 0;
    return this.threshold === 0 ? 1 : Math.min(1, Math.max(0, (night - this.threshold) / 0.03));
  }

  remove(): void {
    this.#remove(this);
  }
}
