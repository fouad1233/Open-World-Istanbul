import type { EntityRef, GameContext, Rng, Vehicle } from '@contracts';
import '@contracts/ext/vehicles.ts';
import { angleDelta, damp, dampAngle } from '@core/math/index.ts';
import { BEAM, HOVER, SIGHT } from '../law/rules.ts';
import { Eye, type Scene, type Unit } from '../scene.ts';
import { Searchlight } from './searchlight.ts';

/** Metres above roofs and street, metres of the circle it flies. */
const HIGH = 44, WIDE = 38;

/** Circles over the suspect with a searchlight. After a while it has to go for fuel. */
export class Helicopter implements Unit {
  readonly vehicle: Vehicle;
  readonly #ctx: GameContext;
  readonly #light: Searchlight;
  readonly #eye: Eye;
  readonly #p: { x: number; y: number; z: number };
  readonly #v = { x: 0, y: 0, z: 0 };
  readonly #beam: { x: number; y: number; z: number };
  #floor: number;
  #angle: number;
  #yaw: number;
  #fuel = HOVER;
  #home = false;
  #shot = 3;
  #survey = 0;
  readonly #rng: Rng;
  sees = false;
  done = false;

  constructor(ctx: GameContext, vehicle: Vehicle, rng: Rng) {
    this.#ctx = ctx;
    this.vehicle = vehicle;
    this.#rng = rng;
    this.#light = new Searchlight(ctx);
    this.#eye = new Eye(SIGHT.helicopter, Math.PI, rng);
    const { x, y, z } = vehicle.position;
    this.#p = { x, y, z };
    this.#beam = { x, y: y - HIGH, z };
    this.#floor = y - HIGH;
    this.#yaw = vehicle.yaw;
    this.#angle = rng.range(0, 6);
    vehicle.siren = true;
    vehicle.engineOn = true;
  }

  get position(): EntityRef['position'] {
    return this.vehicle.position;
  }

  update(dt: number, s: Scene): void {
    const v = this.vehicle, { services } = this.#ctx, me = s.player.position;
    if (!v.alive || !services.tryGet('vehicles')?.all.has(v) || v.driver?.kind === 'player') return this.#end(false);
    this.#fuel -= dt;
    if (this.#fuel < 0 && !this.#home) {
      this.leave();
      if (s.file.level) this.#ctx.events.emit('ui:subtitle', { speaker: 'Telsiz', text: { tr: 'Kartal bir, yakıt bitti. On dakikaya dönerim, kaybetmeyin adamı.', en: 'Eagle one, out of fuel. Back in a moment, do not lose him.' }, seconds: 4 });
    }
    const p = this.#p, u = this.#v, focus = s.file.phase === 'search' ? s.file.last : me, away = Math.hypot(p.x - me.x, p.z - me.z);
    if (this.#home && away > 420) return this.#end(true);
    // Highest roof below, looked at twice a second.
    if ((this.#survey -= dt) < 0) {
      this.#survey = 0.5;
      const from = { x: p.x + u.x * 1.2, y: 400, z: p.z + u.z * 1.2 }, hit = services.get('physics').raycast(from, { x: 0, y: -1, z: 0 }, 420, { layers: ['terrain', 'static'] });
      this.#floor = Math.max(hit?.point[1] ?? 0, services.tryGet('world')?.surfaceHeight(from.x, from.z) ?? 0, 0, me.y - 10);
    }
    this.#angle += dt * 0.23;
    const search = s.file.phase === 'search' && !this.#home, r = search ? Math.min(90, s.file.radius * 0.6) : WIDE;
    const tx = this.#home ? p.x + (p.x - me.x) : focus.x + Math.cos(this.#angle) * r, tz = this.#home ? p.z + (p.z - me.z) : focus.z + Math.sin(this.#angle) * r, dx = tx - p.x, dz = tz - p.z, l = Math.hypot(dx, dz) || 1;
    const pace = Math.min(52, l * 0.9);
    u.x = damp(u.x, (dx / l) * pace, 0.9, dt);
    u.z = damp(u.z, (dz / l) * pace, 0.9, dt);
    u.y = damp(u.y, Math.max(-7, Math.min(9, (this.#floor + HIGH - p.y) * 0.7)), 1.6, dt);
    p.x += u.x * dt;
    p.y += u.y * dt;
    p.z += u.z * dt;
    const speed = Math.hypot(u.x, u.z), course = speed > 6 ? Math.atan2(-u.x, -u.z) : Math.atan2(p.x - focus.x, p.z - focus.z);
    this.#yaw = dampAngle(this.#yaw, course, Math.abs(angleDelta(this.#yaw, course)) > 2 ? 0.9 : 1.6, dt);
    if (v.mode !== 'kinematic') v.mode = 'kinematic';
    v.place([p.x, p.y, p.z], this.#yaw, [u.x, u.y, u.z]);
    this.sees = !this.#home && this.#eye.look(dt, s, p, -1, 0, s.vehicle ?? undefined) && (!search || Math.hypot(this.#beam.x - me.x, this.#beam.z - me.z) < BEAM);
    this.#aim(dt, s, search);
    if (s.file.level >= 5 && s.lethal && this.sees && (this.#shot -= dt) < 0) {
      this.#shot = this.#rng.range(1.8, 3.4);
      services.tryGet('combat')?.shoot?.({ who: v, weapon: 'poyraz', from: [p.x, p.y - 0.6, p.z], at: [me.x + this.#rng.range(-1.6, 1.6), me.y + 0.9, me.z + this.#rng.range(-1.6, 1.6)], scale: 0.35, spread: 0.7 });
    }
  }

  /** The beam sits on a suspect it sees and sweeps the streets when it does not. */
  #aim(dt: number, s: Scene, search: boolean): void {
    const b = this.#beam, me = s.player.position, { last, radius } = s.file, t = this.#ctx.time.elapsed;
    const x = search ? last.x + Math.sin(t * 0.7) * radius * 0.45 : me.x, z = search ? last.z + Math.cos(t * 0.53) * radius * 0.45 : me.z, y = search ? (this.#ctx.services.tryGet('world')?.surfaceHeight(b.x, b.z) ?? me.y) : me.y;
    const k = search ? 1.8 : 3.4;
    b.x = damp(b.x, x, k, dt);
    b.y = damp(b.y, y, k, dt);
    b.z = damp(b.z, z, k, dt);
    const { x: px, z: pz } = this.#p, nose = this.#yaw;
    this.#light.update({ x: px - Math.sin(nose) * 2.3, y: this.#p.y + 0.4, z: pz - Math.cos(nose) * 2.3 }, b, this.#home ? 0 : Math.max(0, s.night * 1.15 - 0.15));
  }

  leave(): void {
    this.#home = true;
  }

  #end(remove: boolean): void {
    if (this.done) return;
    this.done = true;
    this.#light.dispose();
    if (remove) this.#ctx.services.tryGet('vehicles')?.despawn(this.vehicle);
    else if (this.vehicle.alive) this.vehicle.mode = 'dynamic';
  }

  dispose(): void {
    this.#end(true);
  }
}
