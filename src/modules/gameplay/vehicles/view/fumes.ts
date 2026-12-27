import type { Point3, VfxHandle, VfxService } from '@contracts';
import type { VehicleActor } from '../actor.ts';
import { SMOKES } from '../damage.ts';
import { turn } from '../quat.ts';

/** Seconds a wreck burns, and smokes. */
const BURNS_FOR = 14, SMOKES_FOR = 40;
/** Faster than this the wind takes the exhaust before one sees it, metres per second. */
const DRIVES_OFF = 5;

/** Smoke and flames of a broken engine: thin and white first, then black, then fire. The warning before the bang. */
export class Fumes {
  readonly #v: VehicleActor;
  /** Engine in the frame of the vehicle. */
  readonly #engine: Point3;
  readonly #at: Point3 = { x: 0, y: 0, z: 0 };
  #smoke: VfxHandle | null = null;
  #flames: VfxHandle | null = null;
  /** Tail pipe in the frame of the vehicle; none for boats and aircraft. */
  readonly #pipe: Point3 | null;
  readonly #tail: Point3 = { x: 0, y: 0, z: 0 };
  readonly #back: Point3 = { x: 0, y: 0, z: 1 };
  #exhaust: VfxHandle | null = null;
  #ran: boolean | null = null;

  constructor(v: VehicleActor) {
    this.#v = v;
    const { length, height, width } = v.def.dimensions, p = v.def.physics, rear = v.def.class === 'bus' || ('centreOfMass' in p && p.centreOfMass[2] > length * 0.03);
    this.#pipe = 'gears' in p ? { x: -width * 0.28, y: 0.32, z: length * 0.5 } : null;
    this.#engine = 'gears' in p ? { x: 0, y: height * 0.5, z: length * (rear ? 0.38 : -0.39) } : { x: 0, y: height * 0.35, z: length * 0.2 };
  }

  update(vfx: VfxService | undefined, near: boolean): void {
    if (vfx && this.#pipe) this.#breathe(vfx, near);
    const v = this.#v, wreck = v.wreck, wet = v.submerged > 0.5;
    const smoke = !near || wet || !vfx ? 0 : wreck >= 0 ? Math.max(0, 1.6 * (1 - wreck / SMOKES_FOR)) : v.health < SMOKES ? 0.35 + (1 - v.health / SMOKES) * 1.1 : 0;
    const fire = !near || wet || !vfx ? 0 : wreck >= 0 ? Math.max(0, 1.3 * (1 - wreck / BURNS_FOR)) : v.fire >= 0 ? 0.35 + Math.min(1, v.fire / 6) * 0.9 : 0;
    if (!smoke && !fire && !this.#smoke && !this.#flames) return;
    const e = this.#engine, at = turn(v.turn, e.x, e.y, e.z, this.#at), size = Math.min(2.2, v.def.dimensions.length / 4.5);
    at.x += v.position.x;
    at.y += v.position.y;
    at.z += v.position.z;
    this.#smoke = follow(this.#smoke, smoke, at, () => vfx!.emitter('engine-smoke', at, { scale: size }));
    this.#flames = follow(this.#flames, fire, at, () => vfx!.emitter('fire', at, { scale: size * 1.3 }));
  }

  /** A puff when the engine starts, then a thin breath while standing; `vfx` hides it in warm weather. */
  #breathe(vfx: VfxService, near: boolean): void {
    const v = this.#v, on = v.engineOn && v.wreck < 0 && v.submerged < 0.2, started = on && this.#ran === false;
    this.#ran = on;
    const rate = near && on && Math.abs(v.speed) < DRIVES_OFF ? 0.6 : 0;
    if (!started && !rate && !this.#exhaust) return;
    const e = this.#pipe!, at = turn(v.turn, e.x, e.y, e.z, this.#tail), back = turn(v.turn, 0, 0, 1, this.#back);
    at.x += v.position.x;
    at.y += v.position.y;
    at.z += v.position.z;
    // The start is rich and can be seen on a summer day too.
    if (started && near) vfx.burst('exhaust', at, { direction: back });
    if (rate && !this.#exhaust) this.#exhaust = vfx.emitter('exhaust', at, { rate });
    this.#exhaust = follow(this.#exhaust, rate, at, () => this.#exhaust!);
  }

  dispose(): void {
    this.#exhaust?.stop();
    this.#exhaust = null;
    this.#smoke?.stop();
    this.#flames?.stop();
    this.#smoke = this.#flames = null;
  }
}

function follow(handle: VfxHandle | null, rate: number, at: Point3, start: () => VfxHandle): VfxHandle | null {
  if (rate <= 0) {
    handle?.stop();
    return null;
  }
  const h = handle ?? start();
  h.move(at);
  h.setRate(rate);
  return h;
}
