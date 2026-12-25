import type { EntityRef, GameContext, Rng, Vehicle } from '@contracts';
import type { DriverHandle } from '@contracts/ext/drivers.ts';
import '@contracts/ext/combat.ts';
import { SIGHT } from '../law/rules.ts';
import { Eye, type Scene, type Unit } from '../scene.ts';

/** Coast guard: comes alongside, asks through the loudhailer, takes swimmers out of the water. */
export class PoliceBoat implements Unit {
  readonly vehicle: Vehicle;
  readonly #ctx: GameContext;
  readonly #handle: DriverHandle;
  readonly #eye: Eye;
  readonly #rng: Rng;
  sees = false;
  done = false;
  #task = '';
  #wait = 0;
  #shot = 3;
  #talk = 3;
  #home = false;

  constructor(ctx: GameContext, vehicle: Vehicle, handle: DriverHandle, rng: Rng) {
    this.#ctx = ctx;
    this.vehicle = vehicle;
    this.#handle = handle;
    this.#rng = rng;
    this.#eye = new Eye(SIGHT.boat, Math.PI, rng);
    vehicle.siren = true;
    vehicle.lights = 'high';
  }

  get position(): EntityRef['position'] {
    return this.vehicle.position;
  }

  update(dt: number, s: Scene): void {
    const v = this.vehicle, me = s.player.position, d = Math.hypot(me.x - v.position.x, me.z - v.position.z), long = v.def.dimensions.length;
    if (!v.alive || v.driver?.kind === 'player' || d > 900 || (this.#home && d > 260)) return this.#end();
    if (this.#home) return;
    this.sees = this.#eye.look(dt, s, v.position, 5, 0, s.vehicle ?? undefined);
    this.#wait -= dt;
    if (s.file.phase === 'search') {
      if (this.#wait > 0) return;
      this.#wait = 9;
      const { last, radius } = s.file;
      return this.#order('', { to: [last.x + this.#rng.range(-radius, radius), 0, last.z + this.#rng.range(-radius, radius)], topSpeed: 12 });
    }
    // Beside a swimmer it stops, a hull of 27 m is no toy.
    if (s.afloat && !s.vehicle && d < long * 0.9) this.#order('stop', { to: [v.position.x, 0, v.position.z], topSpeed: 2 });
    else this.#order('follow', { follow: s.vehicle ?? s.player, style: 'chase', topSpeed: 24 });
    if (s.afloat && d < long * 0.95 && s.speed < 2.2) {
      if (s.vehicle) s.drag = Math.max(s.drag, dt);
      else s.grab = Math.max(s.grab, dt);
    }
    if ((this.#talk -= dt) < 0 && d < 120) {
      this.#talk = this.#rng.range(14, 24);
      this.#ctx.events.emit('ui:subtitle', { speaker: 'Megafon', text: this.#rng.pick([
        { tr: 'Tekne, motoru kapat! Burası Boğaz, yarış pisti değil!', en: 'You in the boat, engine off! This is the Bosphorus, not a race track!' },
        { tr: 'Sayın yurttaş, akıntı bizden yana. Dur artık.', en: 'Dear citizen, the current is on our side. Stop now.' },
      ]), seconds: 4 });
    }
    if (s.lethal && this.sees && d < 90 && (this.#shot -= dt) < 0) {
      this.#shot = this.#rng.range(1.4, 2.8);
      this.#ctx.services.tryGet('combat')?.shoot?.({ who: v, weapon: 'poyraz', from: [v.position.x, v.position.y + 5.5, v.position.z], at: [me.x + this.#rng.range(-1.5, 1.5), me.y + 0.6, me.z + this.#rng.range(-1.5, 1.5)], scale: 0.35, spread: 1 });
    }
  }

  #order(name: string, task: Parameters<DriverHandle['setTask']>[0]): void {
    if (name && name === this.#task) return;
    this.#task = name;
    this.#handle.setTask(task);
  }

  leave(): void {
    this.#home = true;
    this.vehicle.siren = false;
    if (this.vehicle.alive) this.#handle.setTask({ topSpeed: 9 });
  }

  #end(): void {
    if (this.done) return;
    this.done = true;
    this.#handle.release();
    this.#ctx.services.tryGet('vehicles')?.despawn(this.vehicle);
  }

  dispose(): void {
    this.#end();
  }
}
