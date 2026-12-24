import type { EntityRef, GameContext, Npc, Point3, Vehicle, WantedService } from '@contracts';
import type { CrimeKind, PolicePhase } from '@contracts/ext/wanted.ts';
import '@contracts/ext/combat.ts';
import { Arrest } from './arrest.ts';
import { Dispatch } from './dispatch.ts';
import { Case } from './law/case.ts';
import { Incidents, type Incident } from './law/incidents.ts';
import { DRAG } from './law/rules.ts';
import { Witnesses } from './law/witnesses.ts';
import { Patrols } from './patrols.ts';
import type { Scene } from './scene.ts';
import { View } from './view.ts';

/** Metres per second in town that make an officer whistle: 115 km/h. */
const TOO_FAST = 32;

/** Service `wanted`: crimes come in, police go out. */
export class Wanted implements WantedService {
  readonly file = new Case();
  readonly dispatch: Dispatch;
  readonly patrols: Patrols;
  readonly witnesses: Witnesses;
  readonly arrest: Arrest;
  readonly #ctx: GameContext;
  readonly #incidents = new Incidents();
  readonly #view: View | null;
  readonly #scene: Scene;
  #immune = false;
  #level = 0;
  #phase: PolicePhase = 'clean';
  #phoned: { kind: string; x: number; z: number; by: Npc } | null = null;
  #drawn = 0;
  #looks = '';
  #check = 0;
  #speeding = 0;
  #surrender = 0;
  #dragged = 0;
  #told = false;

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
    const { services } = ctx, ui = services.tryGet('ui'), player = services.get('player');
    this.dispatch = new Dispatch(ctx, () => {});
    this.patrols = new Patrols(ctx, this.dispatch);
    this.witnesses = new Witnesses(ctx, (incident, by) => this.#report(incident, by));
    this.arrest = new Arrest(ctx);
    this.#view = ui && typeof document !== 'undefined' ? new View(ctx, ui) : null;
    this.#scene = {
      ctx, file: this.file, rng: ctx.rng('wanted/scene'), player, vehicle: null, speed: 0, afloat: false, indoors: false, armed: false, lethal: false, gaveUp: false, grab: 0, drag: 0, night: 0,
      crime: (kind, at) => this.crime(kind, at),
    };
  }

  /* ---------------------------------------------------------------- service */

  get level(): number {
    return this.file.level;
  }

  get phase(): PolicePhase {
    return this.file.phase;
  }

  get searchArea(): { x: number; z: number; radius: number } | null {
    return this.file.phase === 'search' ? { ...this.file.last, radius: this.file.radius } : null;
  }

  get escape(): number {
    return this.file.escape;
  }

  get immune(): boolean {
    return this.#immune;
  }

  set immune(on: boolean) {
    this.#immune = on;
    if (on) this.set(0);
  }

  crime(kind: CrimeKind, at: Point3, victim?: EntityRef): void {
    const player = this.#ctx.services.get('player'), now = this.#ctx.time.elapsed, call = this.#phoned;
    if (this.#immune || !player.alive || this.arrest.busy) return;
    if (call && call.kind === kind && Math.hypot(call.x - at.x, call.z - at.z) < 1) {
      // `npcs` has let somebody telephone already.
      this.#phoned = null;
      const known = this.#incidents.match(kind, at, now) ?? this.#incidents.add(kind, at, now);
      if (known && !known.reported) this.#report(known, call.by);
      return;
    }
    const incident = this.#incidents.add(kind, at, now, victim?.id);
    if (!incident) return;
    const heard = victim?.tags.has('police') === true;
    this.witnesses.look(incident, heard || (this.file.phase === 'chase' && this.file.unseen < 1));
  }

  set(level: number): void {
    if (level > 0 && this.#immune) return;
    this.file.set(level, this.#ctx.services.get('player').position);
    if (!level) this.#clean();
    this.#announce();
  }

  surrender(): void {
    if (!this.file.level) return;
    const { services } = this.#ctx;
    this.#surrender = 12;
    services.tryGet('combat')?.select?.(null);
    services.get('player').character.play('hands-up', { upperBody: true, once: true });
  }

  disguise(): boolean {
    return this.file.disguise();
  }

  /* ---------------------------------------------------------------- what others tell */

  /** `npcs` says this right before it reports the crime itself. */
  phoned(kind: string, at: readonly [number, number, number], by: Npc): void {
    this.#phoned = { kind, x: at[0], z: at[2], by };
  }

  #report(incident: Incident, by: EntityRef | null): void {
    if (incident.reported || this.#immune) return;
    incident.reported = true;
    const before = this.file.level;
    this.file.report(incident.kind, incident);
    this.#ctx.events.emit('wanted:reported', { kind: incident.kind, at: [incident.x, incident.y, incident.z], by });
    if (!before && this.file.level && by?.tags.has('police')) this.file.sighted(this.#ctx.services.get('player').position);
    this.#announce();
  }

  /** The bodywork has a new colour. */
  resprayed(): void {
    if (!this.file.level || this.file.phase === 'chase') return;
    this.set(0);
    this.#ctx.events.emit('ui:toast', { text: { tr: 'Yeni boya, yeni hayat. Polis aradığı arabayı bulamıyor.', en: 'New paint, new life. The police cannot find the car they are looking for.' }, seconds: 5 });
  }

  #clean(): void {
    this.#incidents.clear();
    this.witnesses.clear();
    this.dispatch.leave();
    this.#drawn = this.#surrender = 0;
  }

  #announce(): void {
    const { level, phase } = this.file, { events } = this.#ctx;
    if (level !== this.#level) {
      const previous = this.#level;
      this.#level = level;
      events.emit('wanted:changed', { level, previous });
      if (level && !this.#told) {
        this.#told = true;
        const key = this.#ctx.services.tryGet('input')?.label('emote') || 'B';
        events.emit('ui:help', { text: { tr: `Aranıyorsun. Gözden kaybol, ya da ${key} ile ellerini kaldırıp teslim ol.`, en: `You are wanted. Get out of sight, or raise your hands with ${key} and give up.` }, seconds: 8 });
      }
    }
    if (phase !== this.#phase) {
      const previous = this.#phase;
      this.#phase = phase;
      this.#view?.phase(phase);
      events.emit('wanted:phase', { phase, previous });
    }
  }

  /* ---------------------------------------------------------------- frame */

  update(dt: number): void {
    const s = this.#scene, { file } = this, { services, events } = this.#ctx;
    this.#observe(dt, s);
    this.witnesses.update(dt);
    if (!this.arrest.busy) {
      if (file.level) for (const u of this.dispatch.units()) if (u.sees && s.player.alive) {
        file.sighted(s.player.position);
        break;
      }
      const { level } = file;
      let searchers = false;
      for (const u of this.dispatch.units()) searchers ||= file.covers(u.position);
      if (file.update(dt, s.player.position, s.indoors, searchers)) {
        this.#clean();
        events.emit('ui:toast', { text: level > 2 ? { tr: 'Kurtuldun. Bir süre simit bile alma.', en: 'You got away. Do not even buy a simit for a while.' } : { tr: 'Polis vazgeçti. Çaya döndüler.', en: 'The police gave up and went back to their tea.' }, seconds: 5 });
      }
    }
    s.grab = 0;
    s.drag = 0;
    this.dispatch.update(dt, s);
    this.patrols.update(dt, file.level === 0);
    this.#drag(dt, s);
    if (file.level || this.arrest.busy) this.arrest.update(dt, s, () => {
      file.set(0, s.player.position);
      this.#clean();
      this.#announce();
    });
    this.#traffic(dt, s, services.tryGet('roads')?.nearest);
    this.#announce();
    this.#view?.update(s, this.dispatch.units(), file.level ? Math.max(this.arrest.progress, this.#dragged / DRAG) : 0);
  }

  #observe(dt: number, s: Scene): void {
    const { services } = this.#ctx, player = services.get('player'), u = player.velocity, gun = services.tryGet('combat')?.current?.def.kind;
    s.player = player;
    s.vehicle = player.vehicle;
    s.speed = Math.hypot(u.x, u.z);
    s.night = services.tryGet('environment')?.night ?? 0;
    s.indoors = (services.tryGet('interiors')?.current ?? null) !== null;
    s.afloat = player.mode === 'swim' || player.vehicle?.def.kind === 'boat';
    s.armed = gun !== undefined && gun !== 'melee' && gun !== 'thrown';
    // A weapon in the hand is remembered for a while.
    this.#drawn = s.armed ? 14 : this.#drawn - dt;
    s.lethal = this.file.level >= 3 || (this.file.level === 2 && this.#drawn > 0);
    this.#surrender = s.armed || s.speed > 2.5 ? Math.min(this.#surrender, 0) : this.#surrender - dt;
    s.gaveUp = this.#surrender > 0;
    if (this.file.level && player.mode === 'foot' && services.tryGet('input')?.pressed('emote')) this.surrender();
    if ((this.#check -= dt) > 0) return;
    this.#check = 0.7;
    const l = player.character.look, looks = `${l.top.style}${l.top.color}${l.bottom.color}${l.hat?.style}${l.hat?.color}${l.hair.color}|${player.vehicle?.id ?? 'foot'}`;
    if (this.#looks && looks !== this.#looks && this.file.level && this.#changed(looks)) this.file.disguise();
    this.#looks = looks;
  }

  /** Other clothes, or another car than before; getting out and in again does not count. */
  #changed(looks: string): boolean {
    const [clothes, car] = looks.split('|'), [before, last] = this.#looks.split('|');
    return clothes !== before || (car !== last && car !== 'foot');
  }

  /** A hand on the door handle of a standing car. */
  #drag(dt: number, s: Scene): void {
    this.#dragged = s.drag > 0 ? this.#dragged + dt : 0;
    if (this.#dragged < DRAG || !s.vehicle) return;
    this.#dragged = 0;
    const boat = s.vehicle.def.kind === 'boat';
    if (!boat) s.player.exitVehicle();
    else this.arrest.progress = 1;
    this.#ctx.events.emit('ui:subtitle', { speaker: 'Polis', text: { tr: 'İn aşağı, sağa sola bakma!', en: 'Out of the car, eyes on me!' }, seconds: 3 });
    if (boat) s.grab = dt;
  }

  /** Racing past a patrol. */
  #traffic(dt: number, s: Scene, near: unknown): void {
    if (this.file.level || !s.vehicle || s.vehicle.def.kind !== 'car' || s.speed < TOO_FAST || !near) return void (this.#speeding = 0);
    if ((this.#speeding += dt) < 1.2) return;
    this.#speeding = -8;
    const { services } = this.#ctx, me = s.player.position, road = services.tryGet('roads')?.nearest(me.x, me.z, { mode: 'car', maxDistance: 12 });
    if (!road || road.edge.class === 'motorway' || road.edge.class === 'trunk') return;
    const car = this.patrols.car, seen = car && Math.hypot(car.position.x - me.x, car.position.z - me.z) < 70;
    if (!seen && !services.get('entities').nearest(me, 45, (e) => e.kind === 'npc' && e.alive && e.tags.has('police'))) return;
    this.file.report('theft', me);
    this.file.sighted(me);
    this.#ctx.events.emit('ui:toast', { text: { tr: `Radara girdin: ${Math.round(s.speed * 3.6)} km/s. Sağa çek!`, en: `Caught speeding: ${Math.round(s.speed * 3.6)} km/h. Pull over!` }, seconds: 4 });
  }

  /** The player rammed something. */
  crashed(vehicle: Vehicle, other: EntityRef | null, impulse: number): void {
    const mine = this.#ctx.services.get('player').vehicle;
    if (!mine || !other || (vehicle !== mine && other !== mine) || this.file.level) return;
    const hit = vehicle === mine ? other : vehicle, change = impulse / mine.def.physics.mass;
    if (hit.kind !== 'vehicle' || change < 3.5 || Math.abs(mine.speed) + change < 6) return;
    this.crime(hit.tags.has('police') ? 'police-attack' : 'reckless', mine.position, hit);
  }

  get stats(): string {
    const { heat, unseen, known } = this.file, n = this.dispatch.posts.map((p) => p.kind).sort().join(' ');
    return `${this.file.level} stars, heat ${heat.toFixed(0)}, ${this.file.phase} ${unseen.toFixed(0)} s${known ? '' : ', disguised'}; ${n || 'nobody'}; ${this.witnesses.count} calls`;
  }

  dispose(): void {
    this.dispatch.dispose();
    this.patrols.dispose();
    this.witnesses.clear();
    this.arrest.dispose();
    this.#view?.dispose();
  }
}
