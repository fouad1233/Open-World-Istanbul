import type { CarPhysics, VehicleClass, VehicleDef, WheelDef } from '@contracts';
import { clamp } from '@core';

export const G = 9.81;
const AIR = 1.2;

export interface WheelSpec {
  def: WheelDef;
  /** Share of the weight it carries at rest. */
  share: number;
  /** Kilograms on it at rest. */
  mass: number;
  /** Newtons per metre and newton-seconds per metre. */
  spring: number;
  damper: number;
  inertia: number;
  /** Newton-metres. */
  brake: number;
}

/** What the controllers need, worked out once from the numbers of a vehicle definition. */
export interface CarSpec {
  physics: CarPhysics;
  wheels: WheelSpec[];
  /** Ways of the hub from its place at rest. */
  bump: number;
  droop: number;
  wheelbase: number;
  /** z of the axle that does not steer; the car turns around a point on this line. */
  pivotZ: number;
  driven: number;
  /** Metres per second. */
  topSpeed: number;
  /** Newtons at 1 m/s from the air. */
  drag: number;
  downforce: number;
  /** Peak torque at the crank such that the best power equals `power`. */
  torque: number;
  /** Total ratio of every gear, reverse included as `reverse`. */
  ratios: number[];
  reverse: number;
  idle: number;
  character: EngineCharacter;
  /** 0..1 tyres for loose ground. */
  offroad: number;
  maxSteer: number;
  slide: number;
  /** Share of its mass a wheel feels when it pushes along or across: the body gives way by pitching and rolling. */
  yieldAlong: number;
  yieldAcross: number;
}

export type EngineCharacter = 'petrol' | 'diesel' | 'sport' | 'variable' | 'electric' | 'legs';

/** Rotation speed as share of the red line, torque as share of the best. */
const TORQUE: Record<'petrol' | 'diesel' | 'sport', ReadonlyArray<readonly [number, number]>> = {
  petrol: [[0, 0.55], [0.15, 0.7], [0.35, 0.93], [0.6, 1], [0.8, 0.95], [0.92, 0.84], [1, 0.72]],
  diesel: [[0, 0.55], [0.2, 0.8], [0.35, 1], [0.6, 1], [0.8, 0.86], [0.95, 0.66], [1, 0.55]],
  sport: [[0, 0.45], [0.2, 0.66], [0.5, 0.9], [0.72, 1], [0.88, 0.98], [0.96, 0.91], [1, 0.84]],
};

const OFFROAD: Partial<Record<VehicleClass, number>> = { offroad: 1, rally: 0.9, pickup: 0.6, suv: 0.55, fun: 0.5, truck: 0.3 };
const SPORTY: readonly VehicleClass[] = ['sports', 'super', 'race', 'rally', 'motorcycle'];

export function characterOf(def: VehicleDef, physics: CarPhysics): EngineCharacter {
  if (physics.type === 'bicycle') return 'legs';
  const { engine } = def.sound;
  if (engine === 'electric') return 'electric';
  if (physics.gears.length <= 1) return engine === 'scooter' || engine === 'moto' || engine === 'i3' || engine === 'i4' ? 'variable' : 'electric';
  if (engine === 'diesel' || engine === 'truck' || engine === 'bus') return 'diesel';
  return SPORTY.includes(def.class) || engine === 'f1' || engine === 'v10' || engine === 'v12' ? 'sport' : 'petrol';
}

/** Torque as share of the best at a share of the red line. */
export function torqueAt(character: EngineCharacter, x: number): number {
  if (character !== 'petrol' && character !== 'diesel' && character !== 'sport') return 1;
  const c = TORQUE[character];
  if (x <= 0) return c[0]![1];
  for (let i = 1; i < c.length; i++) {
    const [x1, y1] = c[i]!;
    if (x > x1) continue;
    const [x0, y0] = c[i - 1]!;
    return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return Math.max(0, 0.72 - (x - 1) * 6);
}

/** Where the engine gives its best power, as share of the red line. */
function powerPeak(character: EngineCharacter): { at: number; factor: number } {
  let at = 1, best = 0;
  for (let x = 0.3; x <= 1.0001; x += 0.01) {
    const p = torqueAt(character, x) * x;
    if (p > best) [best, at] = [p, x];
  }
  return { at, factor: best };
}

/** Weight on each wheel from the lever arms around the centre of mass. */
function shares(wheels: readonly WheelDef[], centreZ: number): number[] {
  const n = wheels.length;
  const mean = wheels.reduce((s, w) => s + w.position[2], 0) / n;
  const spread = wheels.reduce((s, w) => s + (w.position[2] - mean) ** 2, 0);
  const slope = spread > 1e-6 ? (centreZ - mean) / spread : 0;
  const raw = wheels.map((w) => Math.max(0.15 / n, 1 / n + slope * (w.position[2] - mean)));
  const sum = raw.reduce((a, b) => a + b, 0);
  return raw.map((r) => r / sum);
}

export function carSpec(def: VehicleDef): CarSpec {
  const p = def.physics as CarPhysics;
  if (!('gears' in p)) throw new Error(`${def.id}: physics of type "${def.physics.type}" is not for a car`);
  if (def.wheels.length < 2) throw new Error(`${def.id}: needs at least two wheels`);
  // Arms and legs of the rider are the longer half of the springs of a bicycle.
  const light = p.type === 'bike' || p.type === 'bicycle';
  const { mass } = p, omega = 2 * Math.PI * clamp(p.suspension.hz, 0.9, light ? 2.2 : 5), zeta = clamp(p.suspension.damping, 0.2, 1.1);
  const sag = G / omega ** 2, travel = Math.max(light ? 0.12 : 0.05, p.suspension.travel);
  const share = shares(def.wheels, p.centreOfMass[2]);
  const front = def.wheels.reduce((s, w, i) => s + (w.position[2] < p.centreOfMass[2] ? share[i]! : 0), 0) || 0.5;
  const wheels = def.wheels.map((w, i): WheelSpec => {
    const m = share[i]! * mass;
    // Brakes are stronger in front, more than the weight at rest asks for, because braking loads the nose.
    const isFront = w.position[2] < p.centreOfMass[2];
    const bias = isFront ? Math.min(0.72, front + 0.14) : 1 - Math.min(0.72, front + 0.14);
    return {
      def: w, share: share[i]!, mass: m, spring: m * omega ** 2, damper: 2 * zeta * omega * m,
      inertia: 0.5 * Math.min(m * 0.09, 60 * w.radius ** 2 * (w.width / 0.2)) * w.radius ** 2 * 1.3,
      brake: p.brakeForce * bias * (share[i]! / (isFront ? front : 1 - front)) * w.radius,
    };
  });

  const steered = def.wheels.filter((w) => w.steer), fixed = def.wheels.filter((w) => !w.steer);
  const mid = (list: readonly WheelDef[]): number => list.reduce((s, w) => s + w.position[2], 0) / list.length;
  const zs = def.wheels.map((w) => w.position[2]);
  const pivotZ = fixed.length ? mid(fixed) : (Math.min(...zs) + Math.max(...zs)) / 2;
  const front0 = steered.filter((w) => w.position[2] < pivotZ);
  const wheelbase = Math.max(0.6, front0.length ? pivotZ - mid(front0) : Math.max(...zs) - Math.min(...zs));

  const character = characterOf(def, p), peak = powerPeak(character), watts = Math.max(0.05, p.power) * 1000;
  const topSpeed = p.topSpeedKmh / 3.6;
  const driven = Math.max(1, def.wheels.filter((w) => w.drive).length);
  const radius = (def.wheels.find((w) => w.drive) ?? def.wheels[0]!).radius;
  const redline = (p.redlineRpm * Math.PI) / 30;
  const gears = p.gears.length ? p.gears : [1];
  // Final drive: best power in top gear exactly at top speed.
  const final = (redline * peak.at) / (gears[gears.length - 1]! * (topSpeed / radius));

  const { width, height } = def.dimensions, turn = inertiaOf(1, def.dimensions), lever = p.centreOfMass[1];
  const area = width * height * 0.82, slippery = light ? 0.75 : def.class === 'super' || def.class === 'sports' || def.class === 'race' ? 0.36 : height > 2.2 ? 0.6 : 0.4;
  const air = 0.5 * AIR * area * slippery;
  // The air has to eat the whole power at top speed; where that would be absurd (a bus), a limiter does the rest.
  const balance = (0.93 * watts / topSpeed - 0.012 * mass * G) / topSpeed ** 2;
  return {
    physics: p, wheels, bump: travel * 0.55, droop: Math.max(0.03, Math.min(sag, travel * 0.5)), wheelbase, pivotZ, driven, topSpeed,
    drag: clamp(balance, air * 0.4, air * 1.8), downforce: p.downforce / (100 / 3.6) ** 2,
    torque: watts / (redline * peak.factor), ratios: gears.map((g) => g * final), reverse: Math.max(...gears) * final * 0.9,
    idle: character === 'electric' || character === 'legs' ? 0 : p.redlineRpm * (character === 'diesel' ? 0.22 : 0.13), character,
    offroad: p.type === 'tracked' ? 1 : (OFFROAD[def.class] ?? 0), maxSteer: (clamp(p.maxSteerDeg, 5, 70) * Math.PI) / 180, slide: 0.93 - 0.22 * clamp(p.drift, 0, 1),
    yieldAlong: 1 / (1 + lever ** 2 / turn.x), yieldAcross: 0.9 / (1 + (light ? 0 : (0.7 * lever) ** 2 / turn.z)),
  };
}

/** Principal inertia of the body around x (pitch), y (yaw) and z (roll). */
export function inertiaOf(mass: number, { length, width, height }: { length: number; width: number; height: number }): { x: number; y: number; z: number } {
  const k = mass / 12;
  return { x: k * (length ** 2 + height ** 2) * 0.85, y: k * (length ** 2 + width ** 2) * 0.88, z: k * (width ** 2 + height ** 2) };
}
