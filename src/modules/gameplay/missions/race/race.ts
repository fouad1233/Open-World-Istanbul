import type { Vehicle, VehicleKind } from '@contracts';
import type { RaceCourse, RaceResult } from '@contracts/ext/missions.ts';
import type { Attempt } from '../run/attempt.ts';
import { lapTime } from '../run/words.ts';
import type { Mark } from '../view/stage-view.ts';
import { GhostRecorder, ghostAt } from './ghost.ts';
import { layOut, medalFor, medalTimes, type Laid } from './lay-out.ts';
import { Rival, type Obstacle } from './rival.ts';
import { timeFor, type TrackSample } from './track.ts';

/** Metres between two rows of the grid, to the left and right of the line, and what rivals may use of the way. */
const GRID = { road: { row: 7, side: 1.7, room: 4 }, water: { row: 16, side: 9, room: 30 }, air: { row: 40, side: 28, room: 60 } } as const;
/** From the grid to the player's own vehicle that waits beside it. */
const ASIDE = { road: 3.4, water: 14, air: 0 } as const;
const SURFACE: Partial<Record<VehicleKind, RaceCourse['kind']>> = { car: 'road', bike: 'road', bicycle: 'road', tracked: 'road', boat: 'water' };
const SHAKEN = 1.6, MOST_LATE = 2.5;

interface Opponent {
  vehicle: Vehicle;
  rival: Rival;
  /** Seconds since a hit; the car then belongs to the physics. */
  shaken: number;
  /** Where it really was when it came back, fading out. */
  gap: { x: number; y: number; z: number };
}

export async function runRace(m: Attempt, course: RaceCourse): Promise<RaceResult> {
  const trial = course.rivals.length ? await chooseTrial(m) : true;
  const laid = layOut(course, (at) => m.point(at), m.game.services.tryGet('roads'));
  const race = new Race(m, course, laid, trial);
  await race.lineUp();
  await race.countDown();
  return race.run();
}

async function chooseTrial(m: Attempt): Promise<boolean> {
  if (m.memory.trial === undefined) {
    m.memory.trial = (await m.choose({ tr: 'Nasıl olsun?', en: 'How shall we do it?' }, [
      { tr: 'Yarış: rakiplerle', en: 'Race: with opponents' }, { tr: 'Zamana karşı: yalnız ben ve saat', en: 'Time trial: just me and the clock' },
    ])) === 1;
  }
  return m.memory.trial === true;
}

class Race {
  readonly #m: Attempt;
  readonly #course: RaceCourse;
  readonly #laid: Laid;
  readonly #trial: boolean;
  readonly #opponents: Opponent[] = [];
  readonly #at: TrackSample = { x: 0, y: 0, z: 0, yaw: 0 };
  #car!: Vehicle;
  #time = 0;
  #next = 0;
  #done = 0;
  #rivalTime = 0;
  #away = 0;
  #look = 0;
  #obstacles = new Map<Rival, Obstacle[]>();

  constructor(m: Attempt, course: RaceCourse, laid: Laid, trial: boolean) {
    this.#m = m;
    this.#course = course;
    this.#laid = laid;
    this.#trial = trial;
  }

  #grid(row: number, right: boolean): TrackSample {
    const g = GRID[this.#course.kind], two = this.#m.game.services.tryGet('vehicles')?.catalogue.get(this.#course.vehicle)?.dimensions.width ?? 2;
    return { ...this.#laid.track.at(3 + row * g.row, (right ? 1 : -1) * (this.#course.kind === 'road' ? Math.min(g.side, two * 0.95) : g.side), this.#at) };
  }

  async lineUp(): Promise<void> {
    const m = this.#m, { track } = this.#laid, course = this.#course, vehicles = m.game.services.tryGet('vehicles');
    if (!vehicles) return m.fail({ tr: 'Şehirde araç kalmamış.', en: 'There are no vehicles in town.' });
    const rivals = this.#trial ? [] : course.rivals, mine = this.#grid(0, true), heading = (-mine.yaw * 180) / Math.PI;
    const { physics } = await m.during(vehicles.load(course.vehicle));
    this.#rivalTime = timeFor(track.speeds(physics)) / course.pace;
    const own = m.player?.vehicle ?? null, alike = !!own && SURFACE[own.def.kind] === course.kind, aside = this.#laid.track.at(alike ? 0 : 3, alike ? GRID[course.kind].side + ASIDE[course.kind] : course.kind === 'road' ? 5 : 0, { x: 0, y: 0, z: 0, yaw: 0 });
    // Whoever comes by car finds it again beside the line; it does not go along onto the water or into the sky.
    if (own && !alike) m.player?.exitVehicle();
    if (m.distance([mine.x, mine.y, mine.z]) > 70 || course.kind === 'air') {
      await m.teleport(course.kind === 'air' ? [aside.x, aside.y, aside.z] : [aside.x, aside.y + 0.1, aside.z], { headingDeg: heading, title: m.def.name });
    } else if (own && alike) own.place([aside.x, aside.y + 0.2, aside.z], aside.yaw);
    for (const [i, id] of rivals.entries()) {
      const row = Math.floor(i / 2) + 1, right = i % 2 === 1, spot = this.#grid(row, right);
      const vehicle = await m.vehicle(id, [spot.x, spot.y, spot.z], { headingDeg: (-spot.yaw * 180) / Math.PI });
      vehicle.mode = 'kinematic';
      vehicle.engineOn = true;
      m.own(() => {
        if (vehicle.mode === 'kinematic') vehicle.mode = 'parked';
      });
      // The first one is the one to beat, the others are a little slower each.
      const rival = new Rival(track, track.speeds(vehicle.def.physics), { s: 3 + row * GRID[course.kind].row, side: spotSide(track, spot, 3 + row * GRID[course.kind].row) }, course.pace * (1 - i * 0.022), GRID[course.kind].room);
      this.#opponents.push({ vehicle, rival, shaken: 0, gap: { x: 0, y: 0, z: 0 } });
      this.#seat(vehicle, i);
    }
    this.#car = await m.vehicle(course.vehicle, [mine.x, mine.y, mine.z], { headingDeg: heading, color: course.color, ride: true });
    this.#car.mode = course.kind === 'air' ? 'kinematic' : 'dynamic';
    this.#car.engineOn = true;
    m.player?.enterVehicle(this.#car, 'driver');
    // On foot he opens the door first; the lights wait for him.
    await m.until(() => m.player?.vehicle === this.#car, { timeout: 8 });
  }

  /** A race without heads behind the windows looks haunted. */
  #seat(vehicle: Vehicle, i: number): void {
    const { services } = this.#m.game, npcs = services.tryGet('npcs'), vehicles = services.tryGet('vehicles'), { x, y, z } = vehicle.position;
    if (!npcs || !vehicles) return;
    const driver = npcs.spawn({ archetype: i % 2 ? 'local-woman' : 'local-man', position: [x, y, z], persistent: true, activity: 'idle', tags: ['mission', 'driver'] });
    vehicles.enter(driver, vehicle, 'driver');
    this.#m.own(() => npcs.despawn(driver));
  }

  async countDown(): Promise<void> {
    const m = this.#m, unlock = m.things.add(m.player?.lock('race') ?? (() => {}));
    for (const n of ['3', '2', '1']) {
      m.tools.view.shout({ tr: n, en: n }, 0.9);
      m.sound('ui.notify');
      await m.wait(1);
    }
    m.tools.view.shout({ tr: 'BAS GAZA!', en: 'GO!' }, 1.2);
    unlock();
    if (this.#course.kind === 'air') {
      const car = this.#car, { physics } = car.def, at = this.#grid(0, true), v = physics.type === 'plane' ? (physics.stallSpeedKmh / 3.6) * 1.8 : 12;
      car.mode = 'dynamic';
      car.place([at.x, at.y, at.z], at.yaw, [-Math.sin(at.yaw) * v, 0, -Math.cos(at.yaw) * v]);
      car.controls.throttle = 0.8;
    }
  }

  async run(): Promise<RaceResult> {
    const m = this.#m, { checks } = this.#laid, { view, records } = m.tools, id = this.#course.id, best = records.get(id), old = records.ghost(id);
    const marks = [this.#mark(0), this.#mark(1)], recorder = new GhostRecorder(), ghost = old ? view.ghost(this.#car) : null;
    m.own(() => {
      for (const k of marks) k?.remove();
      ghost?.remove();
    });
    const map = m.game.services.tryGet('map'), blip = { x: 0, y: 0, z: 0 };
    if (map) m.own(map.addBlip({ position: blip, icon: 'race', color: '#4ad7ff', sticky: true }));
    m.line({ tr: 'Süre', en: 'Time' }, () => lapTime(this.#time));
    m.line({ tr: 'Geçiş', en: 'Checkpoint' }, () => `${this.#next}/${checks.length}`);
    if (!this.#trial) m.line({ tr: 'Sıra', en: 'Place' }, () => `${this.#place()}/${this.#opponents.length + 1}`);
    if (best) m.line({ tr: 'Rekorun', en: 'Your best' }, () => lapTime(best.best));
    m.objective({ tr: 'Işıklı geçişlerden geç, bitişe ulaş', en: 'Drive through the glowing gates to the finish' });
    const refresh = (): void => {
      for (const [k, mark] of marks.entries()) this.#dress(mark, this.#next + k);
      const p = checks[Math.min(this.#next, checks.length - 1)]!.position;
      [blip.x, blip.y, blip.z] = p;
    };
    refresh();
    const seconds = await m.waits.ask<number>({ kind: 'race', at: () => checks[Math.min(this.#next, checks.length - 1)]!.position, radius: checks[0]!.radius, vehicle: this.#car }, (dt) => {
      this.#time += dt;
      recorder.tick(this.#time, this.#car);
      this.#drive(dt);
      const g = old && ghostAt(old, this.#time);
      if (g) ghost?.place(g.position, g.yaw);
      this.#watch(dt);
      if (!this.#passed()) return undefined;
      this.#next++;
      m.sound('ui.notify');
      if (this.#next === checks.length) return this.#time;
      refresh();
      return undefined;
    });
    for (const k of marks) k?.remove();
    // Opponents roll on to the finish while the result is shown.
    m.every(0, (dt) => this.#drive(dt));
    const medal = medalFor(seconds, medalTimes(this.#rivalTime)), place = this.#place(), record = records.offer(id, seconds, true, medal);
    if (record) records.setGhost(id, recorder.run);
    return { seconds, place, medal, record };
  }

  #place(): number {
    return 1 + this.#opponents.filter((o) => (o.rival.done ?? Infinity) < this.#time || o.rival.s > this.#done).length;
  }

  #passed(): boolean {
    const c = this.#laid.checks[this.#next]!, p = this.#car.position, inAir = this.#course.kind === 'air';
    // A fast plane does 1.5 m per frame: no gate can be jumped over.
    return Math.hypot(p.x - c.position[0], p.z - c.position[2], inAir ? p.y - c.position[1] : 0) < c.radius;
  }

  #watch(dt: number): void {
    const m = this.#m, before = this.#next ? this.#laid.checks[this.#next - 1]!.s : 0, { x, z } = this.#car.position;
    this.#done = Math.min(this.#laid.checks[this.#next]!.s, Math.max(before, this.#laid.track.progress(x, z, Math.max(before, this.#done))));
    this.#away = m.player?.vehicle === this.#car ? 0 : this.#away + dt;
    if (this.#away > 12) m.end('failed', { tr: 'Aracı bıraktın, yarış sensiz bitti.', en: 'You left your vehicle and the race went on without you.' });
    if (this.#time > this.#rivalTime * MOST_LATE + 30) m.end('failed', { tr: 'Çok geç kaldın, herkes evine gitti.', en: 'Too late, everybody has gone home.' });
  }

  #drive(dt: number): void {
    if ((this.#look -= dt) <= 0) {
      this.#look = 0.15;
      this.#survey();
    }
    for (const o of this.#opponents) this.#move(o, dt);
  }

  #move(o: Opponent, dt: number): void {
    const { vehicle, rival, gap } = o, at = this.#at, { services } = this.#m.game;
    if (vehicle.mode !== 'kinematic') {
      if ((o.shaken += dt) < SHAKEN || !vehicle.alive) return;
      rival.s = this.#laid.track.progress(vehicle.position.x, vehicle.position.z, rival.s);
      rival.v = Math.max(3, vehicle.speed);
      this.#laid.track.at(rival.s, rival.side, at);
      Object.assign(gap, { x: vehicle.position.x - at.x, y: vehicle.position.y - at.y, z: vehicle.position.z - at.z });
      vehicle.mode = 'kinematic';
      o.shaken = 0;
    }
    rival.step(dt, this.#done, this.#obstacles.get(rival));
    if (rival.s >= this.#laid.track.length) rival.done ??= this.#time;
    this.#laid.track.at(rival.s, rival.side, at);
    const fade = Math.exp(-dt * 2.2);
    gap.x *= fade;
    gap.y *= fade;
    gap.z *= fade;
    let y = at.y;
    if (this.#course.kind === 'water') y = (services.tryGet('water')?.heightAt(at.x, at.z) ?? 0) * 0.6;
    else if (this.#course.kind === 'road') {
      const ground = services.tryGet('world')?.surfaceHeight(at.x, at.z, at.y + 1.5) ?? y;
      if (Math.abs(ground - y) < 1.5) y = ground;
    }
    vehicle.place([at.x + gap.x, y + gap.y, at.z + gap.z], at.yaw, [-Math.sin(at.yaw) * rival.v, 0, -Math.cos(at.yaw) * rival.v]);
  }

  /** Other traffic as the opponents see it. */
  #survey(): void {
    const all = this.#m.game.services.tryGet('vehicles')?.all, at = this.#at;
    if (!all || this.#course.kind === 'air') return;
    for (const { vehicle, rival } of this.#opponents) {
      const list = this.#obstacles.get(rival) ?? [];
      list.length = 0;
      this.#laid.track.at(rival.s, 0, at);
      const fx = -Math.sin(at.yaw), fz = -Math.cos(at.yaw);
      for (const v of all) {
        const dx = v.position.x - at.x, dz = v.position.z - at.z, ahead = dx * fx + dz * fz;
        if (v === vehicle || ahead < -4 || ahead > 80 || Math.abs(v.position.y - at.y) > 4) continue;
        list.push({ ahead, side: -dx * fz + dz * fx, speed: v.velocity.x * fx + v.velocity.z * fz });
      }
      this.#obstacles.set(rival, list);
    }
  }

  #mark(offset: number): Mark | null {
    const c = this.#laid.checks[offset];
    if (!c) return null;
    const [x, y, z] = c.position;
    return this.#m.tools.view.mark({ x, y, z }, this.#course.kind === 'air' ? 'ring' : 'check', c.radius);
  }

  #dress(mark: Mark | null, n: number): void {
    const { checks } = this.#laid, c = checks[n], next = checks[n + 1];
    if (!mark) return;
    mark.visible = !!c;
    if (!c) return;
    const [x, y, z] = c.position;
    Object.assign(mark.position, { x, y, z });
    mark.turn = this.#course.kind === 'air' ? c.yaw : next ? Math.atan2(c.position[0] - next.position[0], c.position[2] - next.position[2]) : null;
  }
}

/** Metres to the right of the line. */
function spotSide(track: Laid['track'], spot: TrackSample, s: number): number {
  const c = track.at(s, 0, { x: 0, y: 0, z: 0, yaw: 0 });
  return (spot.x - c.x) * Math.cos(c.yaw) - (spot.z - c.z) * Math.sin(c.yaw);
}

