import type { Vehicle } from '@contracts';
import { Quaternion, Vector3, type Object3D } from 'three/webgpu';
import { damp } from '@core/math/index.ts';
import { HIDDEN_SCALE } from '@kit/aircraft/frame.ts';
import type { HelicopterController } from './helicopter-controller.ts';
import { PlaneController } from './plane-controller.ts';

const X = new Vector3(1, 0, 0), Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
/** A blade that turns faster than this only flickers at 60 pictures per second, rad/s. */
const VISIBLE = 38;
const turned = new Quaternion();

/** `blur` is the veil of a fast propeller or rotor, drawn tiny inside the hub until it is needed. */
interface Part { object: Object3D; blur?: Object3D; rest: Quaternion; axis: Vector3; angle: number }

/** Propellers, rotors, rudders, flaps and wheels of one model, moved by what the controller does. */
export class MovingParts {
  readonly #props: Part[];
  readonly #main: Part[];
  readonly #tail: Part[];
  readonly #hinges: Record<'aileronLeft' | 'aileronRight' | 'elevator' | 'rudder' | 'flap', Part[]>;
  readonly #gear: Part[];
  readonly #wheels: Array<{ part: Part; leg: number; y: number; steer: boolean }>;

  constructor({ model, def }: Vehicle) {
    const find = (names: string, axis: Vector3): Part[] => {
      const out: Part[] = [];
      for (const name of names.split(' ')) {
        for (const suffix of ['', '.1', '.2', '.3', '.4', '.left', '.right', '.nose']) {
          const object = model.node(name + suffix);
          if (object) out.push({ object, blur: model.node(`${name + suffix}.blur`), rest: object.quaternion.clone(), axis, angle: 0 });
        }
      }
      return out;
    };
    this.#props = find('prop propeller', Z);
    this.#main = find('rotor.main', Y);
    this.#tail = find('rotor.tail', X);
    this.#hinges = { aileronLeft: find('aileron.l', X), aileronRight: find('aileron.r', X), elevator: find('elevator', X), rudder: find('rudder', Y), flap: find('flap.l flap.r', X) };
    this.#gear = def.tags?.includes('retractable') ? find('gear', X) : [];
    this.#wheels = def.wheels.flatMap((w, leg) => {
      const object = model.node(w.node);
      return object ? [{ part: { object, rest: object.quaternion.clone(), axis: X, angle: 0 }, leg, y: object.position.y, steer: w.steer }] : [];
    });
  }

  update(craft: PlaneController | HelicopterController, dt: number): void {
    if (craft instanceof PlaneController) this.#plane(craft, dt);
    else {
      spin(this.#main, craft.rotor * 34, craft.rotor > 0.6, dt);
      spin(this.#tail, craft.rotor * 36, craft.rotor > 0.6, dt);
    }
    const legs = craft.undercarriage?.legs;
    if (!legs) return;
    for (const { part, leg: i, y } of this.#wheels) {
      const leg = legs[i];
      if (!leg) continue;
      part.object.position.y = damp(part.object.position.y, y + leg.lift, 25, dt);
      part.angle = (part.angle - leg.spin * dt) % (2 * Math.PI);
      pose(part);
    }
  }

  #plane({ dynamics: d, vehicle, engine }: PlaneController, dt: number): void {
    const { surfaces: s } = d, h = this.#hinges;
    // Hinges sit at the front edge: a positive turn about x lowers the trailing edge.
    hinge(h.elevator, -s.elevator * 0.42);
    hinge(h.aileronLeft, s.aileron * 0.35);
    hinge(h.aileronRight, -s.aileron * 0.35);
    hinge(h.rudder, -s.rudder * 0.42);
    for (const p of h.flap) hinge([p], damp(p.angle, d.flaps * 0.21, 2, dt));
    hinge(this.#gear, (1 - d.gearOut) * 1.55);
    const wind = Math.min(1, d.flow.speed / d.frame.cruise);
    const rate = vehicle.engineOn && !engine.failed ? 90 + 190 * engine.power : 25 * wind;
    spin(this.#props, -VISIBLE * Math.tanh(rate / VISIBLE), rate > 60, dt);
  }
}

function pose({ object, rest, axis, angle }: Part): void {
  object.quaternion.copy(rest).multiply(turned.setFromAxisAngle(axis, angle));
}

function spin(parts: readonly Part[], rate: number, fast: boolean, dt: number): void {
  for (const p of parts) {
    p.angle = (p.angle + rate * dt) % (2 * Math.PI);
    pose(p);
    p.blur?.scale.setScalar(fast ? HIDDEN_SCALE : 1);
  }
}

function hinge(parts: readonly Part[], angle: number): void {
  for (const p of parts) {
    if (p.angle === angle) continue;
    p.angle = angle;
    pose(p);
  }
}
