import type { GameContext } from '@contracts';
import { approach } from '@core';
import type { Lights } from '../line/hazards.ts';
import type { Platform } from '../scenery/stations.ts';
import type { Train } from '../vehicle/train.ts';

/** Doors may open when the middle of the train is this near to its mark, metres. */
const REACH = 9;
/** m/s² that standing passengers do not like. */
const ROUGH = 1.7;
/** m/s: nobody opens doors faster than this. */
const STANDING = 0.12;

/** Points for one stop: metres beside the mark and the hardest jolt since the last station. */
export function rate(off: number, jolt: number, late: number): number {
  const place = 55 * Math.max(0, 1 - Math.max(0, off - 0.3) / 6), soft = 35 * Math.max(0, 1 - Math.max(0, jolt - ROUGH) / 1.6), time = 10 * Math.max(0, 1 - Math.max(0, late - 15) / 90);
  return Math.round(place + soft + time);
}

/** The player in the cab: handle, doors, signals and a friendly score. */
export class Cab {
  readonly train: Train;
  total = 0;
  stops = 0;
  readonly #ctx: GameContext;
  readonly #platforms: readonly Platform[];
  readonly #lights: Lights | null;
  #next: number;
  #served = false;
  #jolt = 0;
  #a = 0;
  #key = false;
  #told = 0;
  #redPassed = false;
  #since = 0;

  constructor(ctx: GameContext, train: Train, platforms: readonly Platform[], lights: Lights | null) {
    this.#ctx = ctx;
    this.train = train;
    this.#platforms = platforms;
    this.#lights = lights;
    train.run.manual = true;
    const at = train.run.stop;
    this.#next = at >= 0 ? at : train.line.nextStop(train.run);
    this.#served = train.doors > 0.3;
    ctx.events.emit('ui:help', { text: { tr: 'W hız, S fren, Boşluk kapılar, H zil. Peronda tam işarette dur, kapıları aç; yolcu binince kapat ve devam et.', en: 'W power, S brake, Space doors, H bell. Stop at the mark, open the doors, close them when people are in, and go on.' }, seconds: 9 });
  }

  get platform(): Platform {
    return this.#platforms[this.#next]!;
  }
  /** Metres to the mark, negative behind it. */
  get off(): number {
    const { circuit } = this.train.line, d = circuit.wrap(this.platform.u - this.train.run.u);
    return d > circuit.length / 2 ? d - circuit.length : d;
  }

  step(dt: number): void {
    const { train, train: { run, vehicle, line } } = this, { controls: c } = vehicle, physics = vehicle.def.physics as { acceleration: number; topSpeedKmh: number };
    const top = Math.min(physics.topSpeedKmh, line.def.topSpeedKmh * 1.25) / 3.6, blocked = train.doors > 0.02;
    const want = c.brake > 0.05 ? -2.3 * c.brake : blocked ? -1 : c.throttle > 0.05 ? physics.acceleration * c.throttle * Math.max(0, 1 - (run.v / top) ** 3) : -0.05;
    this.#a = approach(this.#a, want, (c.brake > 0.9 ? 5 : 2.2) * dt);
    const before = run.v;
    run.v = Math.max(0, run.v + this.#a * dt);
    if (run.v === 0) this.#a = Math.min(0, this.#a) * 0.5;
    if (before > 0.3) this.#jolt = Math.max(this.#jolt, -(run.v - before) / dt);
    const { circuit } = line, end = circuit.legs[run.leg]!, room = end.u1 - run.along;
    // The buffers at the end of the line.
    if (!circuit.loop && !end.leaves && run.v > 0 && room < run.v * dt + 0.05 && room >= 0 && !this.#served) run.v = 0;
    if (run.v > 0) run.move(run.v * dt);
    this.#since += dt;

    const key = c.handbrake > 0.5;
    if (key && !this.#key) this.#doors();
    this.#key = key;
    this.#watch();
  }

  #doors(): void {
    const { train, train: { run } } = this, { events, services } = this.#ctx, audio = services.tryGet('audio');
    if (train.doorsWanted) {
      train.doorsWanted = false;
      audio?.play('rail.door-chime', { position: train.vehicle.position });
      return;
    }
    if (run.v > STANDING) return void events.emit('ui:toast', { text: { tr: 'Önce tam dur, kapılar öyle açılır.', en: 'Stop completely first, then the doors open.' } });
    const off = Math.abs(this.off);
    if (off > REACH) return void events.emit('ui:toast', { text: { tr: 'Burada peron yok, kapılar kilitli.', en: 'There is no platform here, the doors stay locked.' } });
    train.doorSide = this.platform.side;
    train.doorsWanted = true;
    audio?.play('vehicle.bus-door', { position: train.vehicle.position });
    if (this.#served) return;
    this.#served = true;
    const score = rate(off, this.#jolt, run.late);
    this.total += score;
    this.stops++;
    this.#jolt = 0;
    const word = score > 90 ? ['Tereyağı gibi!', 'Smooth as butter!'] : score > 70 ? ['Eline sağlık usta.', 'Nicely done.'] : score > 45 ? ['Fena değil.', 'Not bad.'] : ['Yolcular birbirine tutundu…', 'The passengers held on to each other…'];
    events.emit('ui:toast', { text: { tr: `${this.platform.name}: ${score} puan, işarete ${off.toFixed(1)} m. ${word[0]}`, en: `${this.platform.name}: ${score} points, ${off.toFixed(1)} m from the mark. ${word[1]}` }, icon: 'train', seconds: 5 });
    events.emit('transit:score', { line: train.line.id, stop: this.platform.name, score, total: this.total });
    if (score > 45) services.tryGet('economy')?.earn(Math.round(score / 2), 'rail-shift');
  }

  /** Signals, missed stations and the line at the top of the screen. */
  #watch(): void {
    const { train, train: { run, line } } = this, { events } = this.#ctx;
    const light = this.#lights?.next(train.nose, 160) ?? null;
    if (light?.red && light.distance < 2 && run.v > 1 && !this.#redPassed) {
      this.#redPassed = true;
      this.total -= 25;
      events.emit('ui:toast', { text: { tr: 'Kırmızıda geçtin! −25 puan', en: 'You ran a red light! −25 points' } });
    } else if (!light || light.distance > 10) this.#redPassed = false;
    if (this.off < -REACH - 3) {
      if (!this.#served) {
        this.total -= 50;
        events.emit('ui:subtitle', { speaker: 'Yolcu', text: { tr: `Kaptan, ${this.platform.name} durağını geçtin! Açar mısın kapıyı?`, en: `Driver, you missed ${this.platform.name}! Will you open the door?` }, seconds: 5 });
      }
      this.#served = false;
      this.#next = (this.#next + 1) % line.circuit.stops.length;
    }
    if (this.#since - this.#told < 0.4) return;
    this.#told = this.#since;
    const d = this.off, kmh = Math.round(run.v * 3.6), sign = light ? (light.red ? [' · ışık kırmızı', ' · light red'] : [' · ışık yeşil', ' · light green']) : ['', ''];
    const what = train.doors > 0.5 ? ['kapılar açık', 'doors open'] : [`${Math.abs(d) < 20 ? d.toFixed(1) : Math.round(d)} m`, `${Math.abs(d) < 20 ? d.toFixed(1) : Math.round(d)} m`];
    events.emit('ui:objective', { text: { tr: `${this.platform.name} · ${what[0]} · ${kmh} km/sa${sign[0]} · ${this.total} puan`, en: `${this.platform.name} · ${what[1]} · ${kmh} km/h${sign[1]} · ${this.total} points` } });
  }

  end(): void {
    this.train.run.resume();
    this.train.run.late = 0;
    this.#ctx.events.emit('ui:objective', { text: null });
  }
}
