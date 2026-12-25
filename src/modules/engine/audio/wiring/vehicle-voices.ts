import type { AudioService, Point3, SoundHandle, Vehicle, WorldService, EnvironmentService } from '@contracts';
import { SURFACE_SOUND_ORDER } from '@contracts/ext/audio.ts';
import { clamp } from '@core/math/scalar.ts';
import type { Ear } from '../mix/hearing.ts';
import type { PlayOptions } from '../mix/sound.ts';
import { drive, type Drive } from './drivetrain.ts';
import { gearboxOf, isTuned, Lift, LOUDER, Shift, wander, type Gearbox } from './gearbox.ts';

/** Beyond this distance a vehicle has no sound objects at all; aircraft and ships are heard from further away. */
const RANGE = 220, FAR_RANGE = 2500;
const FAR = new Set(['plane', 'helicopter', 'boat', 'rail']);
const HEAVY = new Set(['bus', 'truck', 'minibus', 'van', 'service', 'emergency']);
/** Metro cars are trains with their own voice. */
const METRO = new Set(['metro', 'funicular']);
const WATER = SURFACE_SOUND_ORDER.indexOf('water');
const turn: Drive = { rpm: 0, load: 0 };
/** What the gearbox does to the engine in this frame; shared, filled anew for every vehicle. */
const play = { load: 1, revs: 1, blip: 0 };

export interface VehicleWorld { world?: WorldService; environment?: EnvironmentService; /** The vehicle the player sits in. */ own: Vehicle | null; /** The ears are inside the player's vehicle, not behind it. */ cabin?: boolean }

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
  #time = 0;
  #acceleration = 0;
  #surface = 0;
  #surfaceIn = 0;
  #pressure = 0;
  #clock = 0;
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

  update(dt: number, w: VehicleWorld): void {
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

    this.#gears(dt);

    const engine = METRO.has(v.def.class) ? 'engine.metro' : s.engine === 'none' ? '' : `engine.${s.engine}`;
    if (engine) this.#loop('engine', engine, v.engineOn, { rpm: this.#rpm * play.revs, load: Math.min(1, this.#load * play.load + play.blip), speed, loud: this.#loud, cabin: own && w.cabin ? 1 : 0 });
    if (own && v.engineOn && !this.#engine && s.engine !== 'electric' && type === 'car') this.#once('vehicle.starter');
    this.#engine = v.engineOn;
    if (type === 'car' || type === 'bike' || type === 'bicycle' || type === 'tracked') this.#wheels(dt, w, speed);
    // The bow wave: the same rush as a tyre in deep water.
    if (type === 'boat') this.#loop('tyres', 'tyre.roll', speed > 1.2, { speed, surface: WATER });
    this.#loop('wind', 'wind.speed', own && speed > 9 && type !== 'rail', { speed: speed * (v.def.kind === 'bike' ? 1.25 : 1) });
    // The alarm is the horn, half a second on, half a second off.
    this.#clock += dt;
    this.#loop('horn', `horn.${s.horn}`, s.horn !== 'none' && (v.controls.horn || (!!v.alarm && this.#clock % 1 < 0.5)));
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
  #gears(dt: number): void {
    const v = this.#v, box = this.#box;
    this.#time += dt;
    const cue = this.#shift.step(dt, v.gear, play);
    // Other people's gear levers stay inside their cars; the air of a truck does not.
    if (cue && v.engineOn && (this.#own || box === 'heavy')) this.#once(cue, v.def.kind === 'bike' ? 0.7 : 1);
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

  #once(id: string, volume = 1): void {
    this.#audio.play(id, { ...this.#options(), volume });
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
    if (!h) this.#loops.set(slot, (h = this.#audio.play(id, this.#options())));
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

/** Gives every vehicle near the listener its voices and takes them away when it leaves. */
export class VehicleVoices {
  readonly #audio: AudioService;
  readonly #voices = new Map<Vehicle, VehicleVoice>();
  #frame = 0;

  constructor(audio: AudioService) {
    this.#audio = audio;
  }

  get count(): number {
    return this.#voices.size;
  }

  update(dt: number, all: Iterable<Vehicle>, ear: Ear, w: VehicleWorld): void {
    this.#frame++;
    for (const v of all) {
      const p: Readonly<Point3> = v.position, far = (p.x - ear.x) ** 2 + (p.z - ear.z) ** 2, range = FAR.has(v.def.kind) ? FAR_RANGE : v.siren ? 1200 : RANGE;
      if (far > DETAIL * DETAIL && (this.#frame + v.id) % 4 && w.own !== v) continue;
      const near = far < range * range && (v.mode !== 'parked' || v.engineOn);
      let voice = this.#voices.get(v);
      if (near && !voice) this.#voices.set(v, (voice = new VehicleVoice(v, this.#audio, w.own === v)));
      if (!voice) continue;
      if (near) voice.update(far > DETAIL * DETAIL && w.own !== v ? dt * 4 : dt, w);
      else this.drop(v);
    }
  }

  drop(v: Vehicle): void {
    this.#voices.get(v)?.stop(0.2);
    this.#voices.delete(v);
  }

  dispose(): void {
    for (const v of [...this.#voices.keys()]) this.drop(v);
  }
}
