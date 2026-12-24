import type { EntityRef, GameContext, Rng, Vec3, Vehicle } from '@contracts';
import type { DriverHandle } from '@contracts/ext/drivers.ts';
import '@contracts/ext/vehicles.ts';
import '@contracts/ext/combat.ts';
import { PACE, SIGHT } from '../law/rules.ts';
import { Eye, type Scene, type Unit } from '../scene.ts';
import { Officer, type Badge } from './officer.ts';

/** Metres from a suspect on foot at which the doors open. */
const STOP = 22;
/** On foot nobody is run over on purpose. */
const TOWN = 15;

/** A car with two or more officers: follows, rams from two stars on, stops and lets them out. */
export class PatrolCar implements Unit {
  readonly vehicle: Vehicle;
  readonly #ctx: GameContext;
  readonly #rng: Rng;
  readonly #badge: Badge;
  readonly #handle: DriverHandle;
  readonly #eye: Eye;
  readonly #hello: (o: Officer) => void;
  /** Officers still inside, without the driver. */
  #inside: number;
  readonly #out: Officer[] = [];
  sees = false;
  done = false;
  #task = '';
  #wait = 0;
  #shot = 2;
  #idle = 0;
  #there = false;
  /** Runs into the suspect on purpose. */
  #push = false;
  #mood = 0;
  #home = false;
  readonly #told = { x: 0, z: 0 };
  readonly #goal = { x: Infinity, z: Infinity };

  constructor(ctx: GameContext, vehicle: Vehicle, handle: DriverHandle, badge: Badge, rng: Rng, hello: (o: Officer) => void) {
    this.#ctx = ctx;
    this.vehicle = vehicle;
    this.#handle = handle;
    this.#badge = badge;
    this.#rng = rng;
    this.#hello = hello;
    this.#inside = vehicle.def.kind === 'bike' || vehicle.def.id === 'water-cannon' ? 0 : badge === 'special' ? 3 : 1;
    this.#eye = new Eye(SIGHT.car, 1.9, rng);
    vehicle.siren = true;
    vehicle.lights = 'high';
  }

  get position(): EntityRef['position'] {
    return this.vehicle.position;
  }

  update(dt: number, s: Scene): void {
    const { vehicle: v } = this, me = s.player.position, d = Math.hypot(me.x - v.position.x, me.z - v.position.z);
    if (this.#home) {
      if (d > 170) this.#end(true);
      return;
    }
    const lost = !v.alive || !v.driver || v.driver.kind === 'player' || !this.#ctx.services.tryGet('vehicles')?.all.has(v);
    if (lost || d > 460) return this.#end(!lost);
    this.sees = this.#eye.look(dt, s, v.position, 1.35, v.yaw, s.vehicle ?? undefined);
    this.#wait -= dt;
    this.#idle = Math.abs(v.speed) < 0.8 ? this.#idle + dt : 0;
    if (s.file.phase === 'search') return this.#search(s);
    this.#there = false;
    if (s.vehicle && !s.afloat) this.#pursue(s, d, dt);
    else this.#corner(s, d);
  }

  #pursue(s: Scene, d: number, dt: number): void {
    const { level } = s.file, v = this.vehicle;
    // Whoever got out runs back when the suspect drives off.
    for (let i = this.#out.length - 1; i >= 0; i--) {
      const o = this.#out[i]!, near = Math.hypot(o.position.x - v.position.x, o.position.z - v.position.z);
      if (o.done) this.#out.splice(i, 1);
      else if (near < 9 && s.speed > 4) {
        o.dispose();
        this.#out.splice(i, 1);
        this.#inside++;
      }
    }
    // At a standing car the doors open, too.
    if (s.speed < 1.5 && d < 16 && Math.abs(v.speed) < 3 && this.#inside) return this.#unload();
    // One star: they stay behind and wait for the driver to see reason. From two on they push now and then, from four on most of the time.
    if ((this.#mood -= dt) < 0) {
      this.#push = level > 1 && !this.#push;
      this.#mood = this.#push ? 2 + level : this.#rng.range(11, 15) - level * 1.6;
    }
    this.#order(`follow ${this.#push}`, { follow: s.vehicle!, style: this.#push ? 'chase' : 'hurried', topSpeed: PACE[level]! });
    if (s.lethal && level >= 3 && this.sees && d < 38 && this.#inside && (this.#shot -= dt) < 0) this.#fire(s, d);
  }

  /** The co-driver leans out; the car, not the head, is what he hits. */
  #fire(s: Scene, d: number): void {
    const v = this.vehicle, t = s.vehicle!, l = d || 1, dx = (t.position.x - v.position.x) / l, dz = (t.position.z - v.position.z) / l;
    this.#shot = this.#rng.range(0.9, 2.2);
    this.#ctx.services.tryGet('combat')?.shoot?.({
      who: v, weapon: this.#badge === 'special' ? 'esekarisi' : 'kirlangic', scale: 0.4, spread: 2.6,
      from: [v.position.x + dx * 1.6, v.position.y + 1.25, v.position.z + dz * 1.6], at: [t.position.x, t.position.y + this.#rng.range(0.2, 0.9), t.position.z],
    });
  }

  /** The suspect is on foot. */
  #corner(s: Scene, d: number): void {
    const v = this.vehicle, me = s.player.position;
    if ((d < STOP || (this.#idle > 1.5 && d < 48)) && !s.afloat) {
      if (Math.abs(v.speed) > 2.5) return this.#brake();
      return this.#unload();
    }
    if (this.#wait > 0 && Math.hypot(this.#goal.x - me.x, this.#goal.z - me.z) < 14) return;
    this.#wait = 1.6;
    this.#drive(me.x, me.y, me.z, 'chase', Math.min(TOWN, PACE[s.file.level]!));
  }

  #brake(): void {
    const { position: p, yaw, speed } = this.vehicle, far = Math.abs(speed) * 0.5;
    this.#order('brake', { to: [p.x - Math.sin(yaw) * far, p.y, p.z - Math.cos(yaw) * far], style: 'chase', topSpeed: 4 });
  }

  #unload(): void {
    this.#brake();
    if (!this.#inside || this.vehicle.def.kind === 'bike') return;
    const v = this.vehicle, doors = this.#ctx.services.tryGet('vehicles'), seats = v.def.seats.filter((x) => x.role !== 'driver');
    for (; this.#inside > 0; this.#inside--) {
      const seat = seats[(this.#inside - 1) % Math.max(1, seats.length)], door = seat && doors?.doorOf?.(v, seat.id), side = this.#inside % 2 ? 1 : -1;
      const at: Vec3 = door?.position ?? [v.position.x + Math.cos(v.yaw) * 1.7 * side, v.position.y, v.position.z - Math.sin(v.yaw) * 1.7 * side];
      const officer = Officer.spawn(this.#ctx, at, v.yaw, this.#badge, this.#rng);
      if (!officer) return;
      if (seat?.door) v.setDoor?.(seat.door, 1);
      this.#out.push(officer);
      this.#hello(officer);
    }
    this.#ctx.services.tryGet('audio')?.play('vehicle.door-open', { position: v.position });
  }

  /** Street by street through the area where the player was seen last. */
  #search(s: Scene): void {
    const { last } = s.file;
    // A new call from somewhere else.
    if (this.#there && Math.hypot(last.x - this.#told.x, last.z - this.#told.z) > 45) this.#there = false;
    if (!this.#there) {
      // First to the place they were told. Nobody in a car: two get out and look on foot.
      const d = Math.hypot(last.x - this.position.x, last.z - this.position.z);
      if (d > 26 && this.#idle < 4) return this.#drive(last.x, s.player.position.y, last.z, 'chase', s.vehicle ? PACE[s.file.level]! : 18, 'told');
      if (Math.abs(this.vehicle.speed) > 2.5) return this.#brake();
      this.#there = true;
      this.#told.x = last.x;
      this.#told.z = last.z;
      if (!s.vehicle) this.#unload();
    }
    if (this.#task.startsWith('search') && this.#wait > 0 && this.#handle.state === 'driving') return;
    const { radius } = s.file, roads = this.#ctx.services.tryGet('roads'), a = this.#rng.range(0, Math.PI * 2), r = radius * Math.sqrt(this.#rng.next()), x = last.x + Math.sin(a) * r, z = last.z + Math.cos(a) * r;
    this.#wait = this.#rng.range(7, 13);
    const spot = roads?.nearest(x, z, { mode: 'car', maxDistance: 90 })?.point ?? ([x, this.position.y, z] as const);
    this.#drive(spot[0], spot[1], spot[2], 'hurried', 14, 'search');
  }

  #drive(x: number, y: number, z: number, style: 'chase' | 'hurried', topSpeed: number, name = 'to'): void {
    this.#goal.x = x;
    this.#goal.z = z;
    this.#task = '';
    this.#order(`${name} ${x.toFixed(0)} ${z.toFixed(0)}`, { to: [x, y, z], style, topSpeed });
  }

  #order(name: string, task: Parameters<DriverHandle['setTask']>[0]): void {
    if (name === this.#task) return;
    this.#task = name;
    if (!name.startsWith('to')) this.#goal.x = Infinity;
    this.#handle.setTask(task);
  }

  leave(): void {
    if (this.#home) return;
    this.#home = true;
    this.vehicle.siren = false;
    this.vehicle.lights = 'low';
    if (this.vehicle.alive) this.#handle.setTask({ style: 'normal' });
  }

  #end(remove: boolean): void {
    if (this.done) return;
    this.done = true;
    this.#handle.release();
    if (remove) this.#ctx.services.tryGet('vehicles')?.despawn(this.vehicle);
    else this.vehicle.siren = false;
  }

  dispose(): void {
    this.#end(true);
  }
}
