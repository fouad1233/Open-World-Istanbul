import type { AudioService, Point3, SoundHandle, Vehicle, WorldService, EnvironmentService } from '@contracts';
import { SURFACE_SOUND_ORDER } from '@contracts/ext/audio.ts';
import { clamp } from '@core/math/scalar.ts';
import type { Ear } from '../mix/hearing.ts';
import type { PlayOptions } from '../mix/sound.ts';
import { drive, type Drive } from './drivetrain.ts';
import { Ignition } from './ignition.ts';
import { gearboxOf, isTuned, Lift, LOUDER, Shift, wander, type Gearbox } from './gearbox.ts';

/** Beyond this distance a vehicle has no sound objects at all; aircraft and ships are heard from further away. */
const RANGE = 140, FAR_RANGE = 2500;
const FAR = new Set(['plane', 'helicopter', 'boat', 'rail']);
const HEAVY = new Set(['bus', 'truck', 'minibus', 'van', 'service', 'emergency']);
/** Metro cars are trains with their own voice. */
const METRO = new Set(['metro', 'funicular']);
const WATER = SURFACE_SOUND_ORDER.indexOf('water');
/** The own engine is held back because it runs for hours; a car that drives past somebody on foot must be heard as a car. */
const PASSING = 1.6, ROLLS = new Set(['engine', 'tyres']);
/** Behind closed windows the gear lever is a short soft click: the recording is cut off after so many seconds. */
const CLICK = 0.2;
const turn: Drive = { rpm: 0, load: 0 };
/** What the gearbox does to the engine in this frame; shared, filled anew for every vehicle. */
const play = { load: 1, revs: 1, blip: 0 };

export interface VehicleWorld { world?: WorldService; environment?: EnvironmentService; /** The vehicle the player sits in. */ own: Vehicle | null; /** It is a car with its windows up. */ closed?: boolean }

/** All sounds of one vehicle. */
class VehicleVoice {
  readonly #v: Vehicle;
  readonly #audio: AudioService;
  readonly #loops = new Map<string, SoundHandle>();
  #own = false;
  #speed = 0;
  #load = 0;
  #rpm = 0;
  #slip = 0;
  readonly #box: Gearbox;
  readonly #shift: Shift;
  readonly #lift: Lift | null;
  readonly #loud: number;
  readonly #ignition = new Ignition();
  #lever: SoundHandle | null = null;
  #leverLeft = 0;
  #time = 0;
  #acceleration = 0;
  #surface = 0;
  #surfaceIn = 0;
  #pressure = 0;
  #wet = false;
  #engine = false;

  constructor(v: Vehicle, audio: AudioService, own: boolean) {
    this.#v = v;
    this.#audio = audio;
    this.#speed = v.speed;
    this.#box = gearboxOf(v.def);
    this.#shift = new Shift(this.#box, v.gear);
    this.#lift = isTuned(v.def) ? new Lift() : null;
    this.#loud = LOUDER[v.def.class] ?? 0;
    // Parked cars have no voice, so a car that gets one with the player inside has just been started.
    this.#engine = v.engineOn && !own;
  }

  get wantsHorn(): boolean {
    return this.#v.controls.horn && this.#v.def.sound.horn !== 'none';
  }

  update(dt: number, w: VehicleWorld, mayHonk: boolean): void {
    const v = this.#v, own = w.own === v, s = v.def.sound, speed = Math.abs(v.speed), type = v.def.physics.type;
    if (own !== this.#own) {
      // The voices of the own vehicle are played without walls between: start them again.
      this.stop(0.1);
      this.#own = own;
    }
    this.#acceleration += ((speed - Math.abs(this.#speed)) / dt - this.#acceleration) * Math.min(1, dt * 4);
    this.#speed = v.speed;
    drive(v, Math.max(0, this.#acceleration), turn);
    this.#load += (turn.load - this.#load) * Math.min(1, dt * 12);
    this.#rpm = this.#rpm > 0 ? this.#rpm + (turn.rpm - this.#rpm) * Math.min(1, dt * 14) : turn.rpm;

    if (own && v.engineOn && !this.#engine && s.engine !== 'electric' && type === 'car') this.#ignition.begin();
    this.#engine = v.engineOn;
    const cue = this.#ignition.step(dt, speed > 1 || Math.max(Math.abs(v.controls.throttle), v.controls.boost) > 0.1);
    if (cue === 'belt') {
      this.#once('body.cloth', 1.4);
      this.#once('home.switch', 1.2);
    } else if (cue) this.#once('vehicle.starter');

    this.#gears(dt, w.closed === true);

    const { flare } = this.#ignition, engine = METRO.has(v.def.class) ? 'engine.metro' : s.engine === 'none' ? '' : `engine.${s.engine}`;
    if (engine) this.#loop('engine', engine, v.engineOn && this.#ignition.running, { rpm: this.#rpm * play.revs * (1 + 0.6 * flare), load: Math.min(1, this.#load * play.load + play.blip + 0.5 * flare), speed, loud: this.#loud });
    if (type === 'car' || type === 'bike' || type === 'bicycle' || type === 'tracked') this.#wheels(dt, w, speed);
    // The bow wave: the same rush as a tyre in deep water.
    if (type === 'boat') this.#loop('tyres', 'tyre.roll', speed > 1.2, { speed, surface: WATER });
    this.#loop('wind', 'wind.speed', own && speed > 9 && type !== 'rail', { speed: speed * (v.def.kind === 'bike' ? 1.25 : 1) });
    this.#loop('horn', `horn.${s.horn}`, mayHonk && this.wantsHorn);
    this.#loop('alarm', 'vehicle.alarm', !!v.alarm);
    this.#loop('siren', `siren.${s.siren}`, v.siren && !!s.siren);
  }

  #wheels(dt: number, w: VehicleWorld, speed: number): void {
    const v = this.#v, p = v.position, vel = v.velocity;
    if ((this.#surfaceIn -= dt) <= 0) {
      this.#surfaceIn = 0.15;
      this.#surface = Math.max(0, SURFACE_SOUND_ORDER.indexOf(v.wheels?.find((x) => x.grounded)?.surface ?? w.world?.surfaceType(p.x, p.z) ?? 'asphalt'));
    }
    // Aloft there is no tyre noise. Vehicles without simulated wheels tell it by falling.
    const grounded = v.wheels ? v.wheels.some((x) => x.grounded) : Math.abs(vel.y) < 6;
    this.#loop('tyres', 'tyre.roll', speed > 1.2 && grounded, { speed, surface: this.#surface, wet: w.environment?.wetness ?? 0 });
    // Without a tyre model: sideways speed of the body; `right` is (cos yaw, -sin yaw) for a model that looks along -Z.
    const side = Math.abs(vel.x * Math.cos(v.yaw) - vel.z * Math.sin(v.yaw)), locked = v.controls.handbrake > 0.5 || (v.controls.brake > 0.9 && this.#acceleration < -7);
    const slip = v.skid ?? (grounded && v.def.kind !== 'bicycle' ? clamp((side - 1.6) / 6, 0, 1) + (locked && speed > 5 ? 0.55 : 0) : 0);
    this.#slip += (Math.min(1, slip) - this.#slip) * Math.min(1, dt * (slip > this.#slip ? 18 : 8));
    this.#loop('skid', 'tyre.skid', this.#slip > 0.12, { slip: this.#slip, surface: this.#surface });

    this.#loop('indicator', 'vehicle.indicator', this.#own && !!v.indicators && v.indicators !== 'off');
    const under = (v.submerged ?? 0) > 0.1;
    if (under && !this.#wet) this.#once('body.splash', 2);
    this.#wet = under;

    const heavy = HEAVY.has(v.def.class);
    this.#loop('beep', 'vehicle.reverse-beep', heavy && v.engineOn && v.speed < -0.4);
    if (heavy) {
      // Air brakes let go when the vehicle has come to rest.
      this.#pressure = speed > 4 ? 1 : this.#pressure;
      if (speed < 0.2 && this.#pressure && (v.def.class === 'bus' || v.def.class === 'truck')) {
        this.#pressure = 0;
        this.#once('vehicle.air-brake');
      }
    }
  }

  /** Gear changes, the breath of a steady engine, the crackle when the foot leaves the pedal. */
  #gears(dt: number, closed: boolean): void {
    const v = this.#v, box = this.#box;
    this.#time += dt;
    const cue = this.#shift.step(dt, v.gear, play);
    // Other people's gear levers stay inside their cars; the air of a truck does not.
    if (cue && v.engineOn && (this.#own || box === 'heavy')) {
      this.#lever = this.#once(cue, v.def.kind === 'bike' ? 0.7 : 1);
      this.#leverLeft = CLICK;
    }
    if (closed && this.#own && this.#lever && (this.#leverLeft -= dt) <= 0) {
      this.#lever.stop(0.1);
      this.#lever = null;
    }
    if (box === 'none') return;
    this.#loop('reverse', 'vehicle.reverse-whine', this.#own && v.gear < 0 && v.engineOn && v.speed < -0.3, { speed: Math.abs(v.speed) });
    const breath = wander(this.#time, v.id);
    play.revs *= 1 + 0.006 * breath;
    play.load *= 1 + 0.12 * wander(this.#time * 0.83, v.id + 7);
    if (!this.#lift || v.def.physics.type !== 'car') return;
    const pedal = Math.max(Math.abs(v.controls.throttle), v.controls.boost);
    if (this.#lift.step(dt, pedal, v.rpm / v.def.physics.redlineRpm, Math.random)) {
      this.#once(v.def.sound.engine === 'i4' || v.def.sound.engine === 'i3' ? 'vehicle.blowoff' : 'vehicle.backfire');
    }
  }

  #options(): PlayOptions {
    return this.#own ? { inside: true } : { position: this.#v.position };
  }

  #once(id: string, volume = 1): SoundHandle {
    return this.#audio.play(id, { ...this.#options(), volume });
  }

  #loop(slot: string, id: string, on: boolean, params?: Record<string, number>): void {
    let h = this.#loops.get(slot);
    if (!on) {
      if (h) {
        h.stop();
        this.#loops.delete(slot);
      }
      return;
    }
    if (!h) this.#loops.set(slot, (h = this.#audio.play(id, ROLLS.has(slot) && !this.#own ? { ...this.#options(), volume: PASSING } : this.#options())));
    if (!this.#own) h.setPosition(this.#v.position);
    for (const name in params) h.setParam(name, params[name]!);
  }

  stop(fade?: number): void {
    for (const h of this.#loops.values()) h.stop(fade);
    this.#loops.clear();
  }
}

/** Beyond this distance a vehicle is looked at every fourth frame only. */
const DETAIL = 45;
/** So many vehicles sound next to the own one, the nearest; sirens, ships and aircraft count as nearer than they are. */
const MOST = 11, CHOOSE_EVERY = 0.3;
/** Metres to a vehicle, also a parked one, from which the player may get in soon. */
const STEP_IN = 15;
/** Neighbours honk one at a time, and only this near. The horns of ships and trains reach further. */
const HONK_RANGE = 25;

const audible = (v: Vehicle): boolean => v.mode !== 'parked' || v.engineOn || !!v.alarm;
const reach = (v: Vehicle): number => (FAR.has(v.def.kind) ? FAR_RANGE : v.siren ? 1200 : RANGE);

/** Gives every vehicle near the listener its voices and takes them away when it leaves. */
export class VehicleVoices {
  readonly #audio: AudioService;
  readonly #fetch: (id: string) => void;
  readonly #fetched = new Set<string>();
  readonly #voices = new Map<Vehicle, VehicleVoice>();
  /** Squared distances of the nearest vehicles, sorted. */
  readonly #near = new Float64Array(MOST);
  #limit = Infinity;
  #chooseIn = 0;
  #honking: Vehicle | null = null;
  #frame = 0;

  /** `fetch` gets the recordings of an engine ready before it runs. */
  constructor(audio: AudioService, fetch: (id: string) => void = () => {}) {
    this.#audio = audio;
    this.#fetch = fetch;
  }

  get count(): number {
    return this.#voices.size;
  }

  update(dt: number, all: Iterable<Vehicle>, ear: Ear, w: VehicleWorld): void {
    this.#frame++;
    if ((this.#chooseIn -= dt) <= 0) this.#choose(all, ear, w);
    if (this.#honking && (!this.#voices.get(this.#honking)?.wantsHorn)) this.#honking = null;
    for (const v of all) {
      const p: Readonly<Point3> = v.position, far = (p.x - ear.x) ** 2 + (p.z - ear.z) ** 2, own = w.own === v;
      if (far > DETAIL * DETAIL && (this.#frame + v.id) % 4 && !own) continue;
      const near = own || (audible(v) && far / reach(v) ** 2 <= this.#limit);
      let voice = this.#voices.get(v);
      if (near && !voice && (own || this.#voices.size - (w.own && this.#voices.has(w.own) ? 1 : 0) < MOST)) this.#voices.set(v, (voice = new VehicleVoice(v, this.#audio, own)));
      if (!voice) continue;
      if (!near) {
        this.drop(v);
        continue;
      }
      const big = FAR.has(v.def.kind);
      if (!own && !big && !this.#honking && voice.wantsHorn && far < HONK_RANGE * HONK_RANGE) this.#honking = v;
      voice.update(far > DETAIL * DETAIL && !own ? dt * 4 : dt, w, own || big || this.#honking === v);
    }
  }

  /** Sets the distance (as a share of each vehicle's reach, squared) up to which vehicles get a voice. */
  #choose(all: Iterable<Vehicle>, ear: Ear, w: VehicleWorld): void {
    this.#chooseIn = CHOOSE_EVERY;
    const near = this.#near;
    near.fill(Infinity);
    for (const v of all) {
      const metres = (v.position.x - ear.x) ** 2 + (v.position.z - ear.z) ** 2, { engine } = v.def.sound;
      if (metres < STEP_IN * STEP_IN && engine !== 'none' && !this.#fetched.has(engine)) {
        this.#fetched.add(engine);
        this.#fetch(`engine.${engine}`);
      }
      if (v === w.own || !audible(v)) continue;
      const far = metres / reach(v) ** 2;
      if (far > 1 || far >= near[MOST - 1]!) continue;
      let i = MOST - 1;
      for (; i > 0 && near[i - 1]! > far; i--) near[i]! = near[i - 1]!;
      near[i]! = far;
    }
    // A little slack, so that two cars side by side do not take turns.
    this.#limit = Math.min(1, near[MOST - 1]! * 1.05);
  }

  drop(v: Vehicle): void {
    this.#voices.get(v)?.stop(0.2);
    this.#voices.delete(v);
  }

  dispose(): void {
    for (const v of [...this.#voices.keys()]) this.drop(v);
  }
}
