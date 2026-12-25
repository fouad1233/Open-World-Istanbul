import { approach, clamp, damp } from '@core';
import { torqueAt, type CarSpec } from './spec.ts';

const RPM = 30 / Math.PI;
/** Seconds without drive for a change up; down is quicker. Long enough to be felt and heard. */
const SHIFT = { sport: 0.15, petrol: 0.22, diesel: 0.28 }, SHORTEST = 0.12;

/** Engine, clutch and automatic gearbox. Give it the pedals and the speed of the driven wheels, get torque at the wheels. */
export class Drivetrain {
  /** -1 reverse, 0 neutral, 1.. forwards. */
  gear = 1;
  rpm = 0;
  /** 0..1 how hard the engine works. */
  load = 0;
  readonly #spec: CarSpec;
  /** Seconds until the clutch is closed again. */
  #shifting = 0;
  #sinceShift = 1;

  constructor(spec: CarSpec) {
    this.#spec = spec;
    this.rpm = spec.idle;
  }

  /** Crank radians per second for a wheel speed. */
  ratio(gear = this.gear): number {
    const { ratios, reverse } = this.#spec;
    return gear < 0 ? reverse : gear === 0 ? 0 : ratios[Math.min(gear, ratios.length) - 1]!;
  }

  reset(speed: number): void {
    this.gear = 1;
    this.#shifting = 0;
    if (speed > 1) while (this.gear < this.#spec.ratios.length && this.#rpmAt(speed, this.gear) > this.#spec.physics.redlineRpm * 0.55) this.gear++;
    this.rpm = this.#spec.idle;
  }

  #rpmAt(speed: number, gear: number): number {
    return (speed / this.#spec.wheels[0]!.def.radius) * this.ratio(gear) * RPM;
  }

  /** Newtons at the road at full throttle. */
  force(speed: number, gear: number): number {
    const { torque, character, physics } = this.#spec, rpm = Math.max(this.#rpmAt(speed, gear), this.#spec.idle + physics.redlineRpm * 0.12);
    return (torque * torqueAt(character, rpm / physics.redlineRpm) * this.ratio(gear)) / this.#spec.wheels[0]!.def.radius;
  }

  get shifting(): boolean {
    return this.#shifting > 0;
  }

  /**
   * `omega` = mean speed of the driven wheels (forwards positive), `speed` = of the car, `steady` = the tyres hold, so the
   * wheel speed means something. Returns the torque for all driven wheels together, negative = pulls backwards.
   */
  step(dt: number, throttle: number, omega: number, speed: number, steady: boolean, on: boolean): number {
    const s = this.#spec, { character, physics: p } = s, forwards = this.gear >= 0 ? 1 : -1;
    this.#shifting = Math.max(0, this.#shifting - dt);
    this.#sinceShift += dt;
    if (!on) {
      this.rpm = damp(this.rpm, 0, 4, dt);
      this.load = 0;
      return 0;
    }
    if (this.gear === 0) return this.#idle(dt, throttle);
    const v = Math.abs(speed);
    if (character === 'electric' || character === 'variable' || character === 'legs') return this.#stepless(dt, throttle, omega, v) * forwards;

    if (this.gear > 0 && steady) this.#shift(v, throttle);
    const ratio = this.ratio(), wheelRpm = Math.max(0, omega * forwards) * ratio * RPM;
    // The clutch slips until the wheels are fast enough.
    const launch = s.idle + throttle * p.redlineRpm * (character === 'diesel' ? 0.25 : 0.33);
    const target = this.#shifting > 0 ? Math.max(s.idle, wheelRpm) : Math.max(launch, wheelRpm);
    // With the clutch open the flywheel needs a moment to fall to the next gear.
    this.rpm = approach(damp(this.rpm, target, this.#shifting > 0 ? 11 : 18, dt), target, p.redlineRpm * dt * 0.3);
    if (this.#shifting > 0) {
      this.load = damp(this.load, 0, 20, dt);
      return 0;
    }
    this.load = damp(this.load, throttle, 14, dt);
    const x = Math.max(wheelRpm, launch) / p.redlineRpm;
    let torque = throttle * s.torque * torqueAt(character, x);
    if (wheelRpm > p.redlineRpm) torque = 0;
    torque *= this.#limiter(v);
    const pumping = s.torque * 0.16 * (1 - throttle) * clamp((wheelRpm - s.idle) / p.redlineRpm, 0, 1);
    return (torque - pumping) * ratio * forwards;
  }

  /** One ratio: full push from the start, then what the power allows. */
  #stepless(dt: number, throttle: number, omega: number, v: number): number {
    const { character, physics: p, topSpeed, wheels, idle } = this.#spec, radius = wheels[0]!.def.radius;
    const base = topSpeed * (character === 'legs' ? 0.1 : 0.27), surface = Math.max(v, Math.abs(omega) * radius);
    const push = (p.power * 1000) / Math.max(base, surface);
    this.load = damp(this.load, throttle, 14, dt);
    const share = Math.min(1.05, surface / topSpeed);
    const target = character === 'variable'
      ? idle + (p.redlineRpm - idle) * Math.max(throttle * (0.55 + 0.42 * share), share * 0.8)
      : p.redlineRpm * share;
    this.rpm = damp(this.rpm, target, 9, dt);
    // Electric motors and scooters slow down by themselves when the hand lets go; legs roll on.
    const lift = character === 'legs' ? 0 : p.mass * (character === 'electric' ? 0.9 : 0.5) * (1 - throttle) * clamp(v / 3, 0, 1);
    return (push * throttle * this.#limiter(v) - lift) * radius;
  }

  #idle(dt: number, throttle: number): number {
    const { idle, physics: p } = this.#spec;
    this.load = damp(this.load, throttle, 10, dt);
    this.rpm = damp(this.rpm, idle + (p.redlineRpm * 0.93 - idle) * throttle, throttle > 0 ? 6 : 3, dt);
    return 0;
  }

  #limiter(v: number): number {
    const top = this.gear < 0 ? Math.min(14, this.#spec.topSpeed * 0.4) : this.#spec.topSpeed;
    return clamp((1.025 - v / top) / 0.03, 0, 1);
  }

  #shift(v: number, throttle: number): void {
    const s = this.#spec, red = s.physics.redlineRpm, count = s.ratios.length;
    if (this.#shifting > 0 || this.#sinceShift < 0.35) return;
    // The driven wheels turn a little faster than the road: the engine is what must not pass the red line.
    const rpm = Math.max(this.#rpmAt(v, this.gear), this.rpm);
    if (this.gear < count) {
      // Easy on the pedal it shifts early, at full throttle where the next gear pulls just as hard.
      const early = red * (0.36 + 0.42 * throttle), full = throttle > 0.85;
      if (full ? rpm > red * 0.96 || (rpm > red * 0.6 && this.force(v, this.gear + 1) >= this.force(v, this.gear)) : rpm > early) return this.#engage(this.gear + 1);
    }
    if (this.gear > 1) {
      const lower = this.#rpmAt(v, this.gear - 1);
      const wants = throttle > 0.85 ? lower < red * 0.86 && this.force(v, this.gear - 1) > this.force(v, this.gear) * 1.06 : lower < red * (0.26 + 0.3 * throttle);
      if (wants || this.#rpmAt(v, this.gear) < s.idle * 1.05) this.#engage(this.gear - 1);
    }
  }

  #engage(gear: number): void {
    const { character } = this.#spec, up = gear > this.gear;
    this.gear = gear;
    this.#sinceShift = 0;
    this.#shifting = SHIFT[character as keyof typeof SHIFT] * (up ? 1 : 0.7);
    this.#shifting = Math.max(this.#shifting, SHORTEST);
  }
}
