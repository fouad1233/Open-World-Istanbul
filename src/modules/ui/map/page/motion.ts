import { MapView } from '../projection.ts';

const CLOSEST = 0.16;

/** Smooth pan and zoom: wishes go in, the view follows. */
export class Motion {
  readonly view: MapView;
  readonly #world: { x0: number; z0: number; x1: number; z1: number };
  #scale: number;
  /** Screen point that stays under the pointer while the scale changes. */
  #hold: { x: number; y: number } | null = null;
  /** Pixels per second after letting go. */
  #drift = { x: 0, y: 0 };
  #flight: { x: number; z: number; scale: number; from: { x: number; z: number; scale: number }; t: number; seconds: number } | null = null;
  /** The view changed since the last look at it. */
  moved = true;

  constructor(view: MapView, world: { x0: number; z0: number; x1: number; z1: number }) {
    this.view = view;
    this.#world = world;
    this.#scale = view.scale;
  }

  get widest(): number {
    return Math.max((this.#world.x1 - this.#world.x0) / this.view.width, (this.#world.z1 - this.#world.z0) / this.view.height);
  }

  /** At once, without a movement. */
  jump(x: number, z: number, scale: number): void {
    Object.assign(this.view, { x, z, scale });
    this.#scale = scale;
    this.#flight = null;
    this.#drift = { x: 0, y: 0 };
    this.#limit();
  }

  /** Out, over and in again, like a camera on a crane. */
  fly(x: number, z: number, scale: number): void {
    const v = this.view, way = Math.hypot(x - v.x, z - v.z) / Math.min(v.width, v.height);
    this.#flight = { x, z, scale, from: { x: v.x, z: v.z, scale: v.scale }, t: 0, seconds: Math.min(1.5, 0.45 + 0.16 * Math.log2(1 + way / Math.max(v.scale, scale))) };
    this.#drift = { x: 0, y: 0 };
  }

  pan(dx: number, dy: number): void {
    this.#flight = null;
    this.view.x -= dx * this.view.scale;
    this.view.z -= dy * this.view.scale;
    this.#limit();
  }

  release(vx: number, vy: number): void {
    this.#drift = Math.hypot(vx, vy) > 60 ? { x: vx, y: vy } : { x: 0, y: 0 };
  }

  /** `factor` > 1 = closer. */
  zoom(factor: number, x = this.view.width / 2, y = this.view.height / 2, atOnce = false): void {
    this.#flight = null;
    this.#scale = Math.min(this.widest, Math.max(CLOSEST, this.#scale / factor));
    this.#hold = { x, y };
    if (atOnce) this.#step(1);
  }

  #step(share: number): void {
    const v = this.view, next = v.scale * (this.#scale / v.scale) ** share;
    v.zoomAt(this.#hold?.x ?? v.width / 2, this.#hold?.y ?? v.height / 2, Math.abs(next / this.#scale - 1) < 0.002 ? this.#scale : next);
    this.#limit();
  }

  #limit(): void {
    const v = this.view, w = this.#world;
    v.x = Math.min(w.x1, Math.max(w.x0, v.x));
    v.z = Math.min(w.z1, Math.max(w.z0, v.z));
    this.moved = true;
  }

  update(dt: number): void {
    const f = this.#flight;
    if (f) {
      f.t = Math.min(1, f.t + dt / f.seconds);
      const e = f.t * f.t * (3 - 2 * f.t), v = this.view, way = Math.hypot(f.x - f.from.x, f.z - f.from.z);
      const top = Math.max(f.from.scale, f.scale, Math.min(this.widest, way / Math.min(v.width, v.height)));
      const low = f.from.scale * (f.scale / f.from.scale) ** e, arch = Math.sin(Math.PI * e);
      v.scale = this.#scale = low * (Math.max(1, top / Math.max(f.from.scale, f.scale)) ** arch);
      v.x = f.from.x + (f.x - f.from.x) * e;
      v.z = f.from.z + (f.z - f.from.z) * e;
      if (f.t === 1) this.#flight = null;
      this.moved = true;
      return;
    }
    if (this.view.scale !== this.#scale) this.#step(1 - Math.exp(-dt * 14));
    if (this.#drift.x || this.#drift.y) {
      this.pan(this.#drift.x * dt, this.#drift.y * dt);
      const k = Math.exp(-dt * 4.5);
      this.#drift.x *= k;
      this.#drift.y *= k;
      if (Math.hypot(this.#drift.x, this.#drift.y) < 12) this.#drift = { x: 0, y: 0 };
    }
  }
}
