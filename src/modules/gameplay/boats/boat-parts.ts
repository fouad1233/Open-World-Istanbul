import type { Vehicle } from '@contracts';
import { Quaternion, Vector3, type Object3D } from 'three/webgpu';
import type { BoatController } from './boat-controller.ts';

const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
/** A blade that turns faster than this only flickers at 60 pictures per second, rad/s. */
const VISIBLE = 30;
const turned = new Quaternion();

interface Part { object: Object3D; rest: Quaternion; axis: Vector3; angle: number }

/** Propellers, rudders, outboards, helm and radar of one model. */
export class BoatParts {
  readonly #screws: Part[] = [];
  readonly #rudders: Part[] = [];
  readonly #helm: Part[] = [];
  readonly #radar: Part[] = [];

  constructor({ model }: Vehicle) {
    const take = (into: Part[], name: string, axis: Vector3): void => {
      const object = model.node(name);
      if (object) into.push({ object, rest: object.quaternion.clone(), axis, angle: 0 });
    };
    for (const n of ['', '.1', '.2', '.3', '.4']) {
      take(this.#screws, `propeller${n}`, Z);
      take(this.#screws, `motor${n}.prop`, Z);
      take(this.#rudders, `rudder${n}`, Y);
      take(this.#rudders, `motor${n}`, Y);
    }
    take(this.#helm, 'wheel', Z);
    take(this.#radar, 'radar', Y);
  }

  update(boat: BoatController, dt: number): void {
    const { lever } = boat.dynamics.engine, steer = boat.vehicle.controls.steer;
    for (const p of this.#screws) turn(p, p.angle - VISIBLE * Math.tanh(lever * 4) * dt);
    // Rudder to starboard: its trailing edge goes to the right, and an outboard pushes the stern to the left.
    for (const p of this.#rudders) turn(p, p.angle + (steer * 0.52 - p.angle) * Math.min(1, 6 * dt));
    for (const p of this.#helm) turn(p, p.angle + (-steer * 2.4 - p.angle) * Math.min(1, 6 * dt));
    if (boat.vehicle.engineOn) for (const p of this.#radar) turn(p, p.angle + 2.5 * dt);
  }
}

function turn(part: Part, angle: number): void {
  if (part.angle === angle) return;
  part.angle = angle % (2 * Math.PI);
  part.object.quaternion.copy(part.rest).multiply(turned.setFromAxisAngle(part.axis, part.angle));
}
