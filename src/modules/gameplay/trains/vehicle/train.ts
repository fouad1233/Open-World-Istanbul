import type { GameClock, PhysicsService, Point3, Vec3, Vehicle } from '@contracts';
import { clamp } from '@core';
import type { RailVehicleDef } from '@kit/rail/set.ts';
import type { TrackPoint } from '../line/circuit.ts';
import type { Line } from '../line/line.ts';
import type { Run } from '../line/run.ts';
import { coachesOf, type Coach } from './coach.ts';
import { carPose, Deck, mixPose, rotate, setPose, type CarPose } from './deck.ts';

/** Metres from the rope down to the floor of a cabin. */
const HANG = 4.35;
/** Seconds for doors to slide. */
const DOOR_TIME = 1.6;

/** A run near the player: a real vehicle whose cars follow the track one by one. */
export class Train {
  readonly line: Line;
  readonly run: Run;
  readonly vehicle: Vehicle;
  readonly coaches: readonly Coach[];
  /** -1 = the vehicle runs backwards, because it turned round with the player inside. */
  sense: 1 | -1 = 1;
  /** 0 = shut, 1 = open; `doorSide` is seen in the direction of travel. */
  doors = 0;
  doorSide: 1 | -1 = 1;
  doorsWanted = false;
  /** Seconds of game time until which it waits for somebody at the door, and until which its bell rings. */
  held = 0;
  ring = 0;
  /** It belongs to no line: somebody brought it here. */
  guest = false;
  decks: Deck[] = [];
  readonly velocity: Point3 = { x: 0, y: 0, z: 0 };
  readonly #time: GameClock;
  readonly #before: CarPose[];
  readonly #now: CarPose[];
  readonly #shown: CarPose[];
  readonly #lead = carPose();
  readonly #rest = new Map<string, Vec3>();
  #frame = -1;
  #leg: number;
  #doorsDrawn = -1;
  #fresh = true;

  constructor(line: Line, run: Run, vehicle: Vehicle, time: GameClock) {
    this.line = line;
    this.run = run;
    this.vehicle = vehicle;
    this.#time = time;
    this.coaches = coachesOf(vehicle.def as RailVehicleDef);
    this.#before = this.coaches.map(carPose);
    this.#now = this.coaches.map(carPose);
    this.#shown = this.coaches.map(carPose);
    this.#leg = run.leg;
    // The straight hull of the whole train would cut corners; the decks replace it.
    this.hull(false);
    this.step(1 / 60);
    this.step(1 / 60);
  }

  hull(on: boolean): void {
    const { body } = this.vehicle;
    for (let i = 0; i < body.numColliders(); i++) body.collider(i).setEnabled(on);
  }

  /** Metres of the circuit at the first point of the train in the direction of travel. */
  get nose(): number {
    return this.run.u + this.line.circuit.half;
  }

  /** After the run has moved: where every car is now. */
  step(dt: number): void {
    const { run, line: { circuit } } = this, rope = circuit.kind === 'cable-car';
    if (run.leg !== this.#leg) {
      const from = circuit.legs[this.#leg]!;
      this.#leg = run.leg;
      if (!from.leaves && !rope) this.sense = this.sense > 0 ? -1 : 1;
      else this.#fresh = true;
    }
    const k = this.sense, base = run.along;
    for (const [i, c] of this.coaches.entries()) {
      const z = c.car.z;
      circuit.at(base - k * (z + c.front), this.#leg, A);
      circuit.at(base - k * (z + c.rear), this.#leg, B);
      const dx = A.x - B.x, dy = A.y - B.y, dz = A.z - B.z, share = c.front / (c.front - c.rear), yaw = rope ? A.yaw : Math.atan2(-dx, -dz);
      if (!this.#fresh) copyPose(this.#before[i]!, this.#now[i]!);
      setPose(this.#now[i]!, A.x - dx * share, A.y - dy * share - (rope ? HANG : 0), A.z - dz * share, yaw, rope ? 0 : Math.atan2(dy, Math.hypot(dx, dz)));
      if (this.#fresh) copyPose(this.#before[i]!, this.#now[i]!);
    }
    circuit.at(base, this.#leg, A);
    this.velocity.x = -Math.sin(A.yaw) * run.v;
    this.velocity.y = Math.tan(A.pitch) * run.v;
    this.velocity.z = -Math.cos(A.yaw) * run.v;
    this.#frame = -1;
    this.#fresh = false;
    for (const [i, d] of this.decks.entries()) d.move(this.#now[i]!, this.velocity);
    this.#moveVehicle();

    const want = this.doorsWanted ? 1 : 0;
    if (this.doors !== want) {
      this.doors = clamp(this.doors + Math.sign(want - this.doors) * (dt / DOOR_TIME), 0, 1);
      // Free to walk through when half open, shut when nobody fits any more.
      for (const d of this.decks) d.openDoors(this.doors > 0.45 ? this.doorSide * this.sense : 0);
    }
    this.vehicle.controls.brake = run.v < 0.1 || run.free < 30 ? 0.5 : 0;
  }

  /** The vehicle itself rides with the leading car: driver, lamps and camera are exact there. */
  #moveVehicle(): void {
    const { vehicle } = this, i = this.sense > 0 ? 0 : this.coaches.length - 1, car = this.#now[i]!, lead = this.#lead, z = this.coaches[i]!.car.z;
    rotate(car.q, 0, 0, -z, P);
    lead.x = car.x + P.x;
    lead.y = car.y + P.y;
    lead.z = car.z + P.z;
    if (vehicle.mode === 'dynamic') {
      vehicle.body.setNextKinematicTranslation(lead);
      vehicle.body.setNextKinematicRotation(car.q);
    } else vehicle.place([lead.x, lead.y, lead.z], car.yaw, [this.velocity.x, this.velocity.y, this.velocity.z]);
  }

  /** Where a car is drawn in this frame, right at any moment of the frame. */
  shown(i: number): CarPose {
    if (this.#frame !== this.#time.frame) {
      this.#frame = this.#time.frame;
      for (let k = 0; k < this.#shown.length; k++) mixPose(this.#before[k]!, this.#now[k]!, clamp(this.#time.alpha, 0, 1), this.#shown[k]!);
    }
    return this.#shown[i]!;
  }

  /** Bends the picture of the train: its cars are nodes of one model. */
  draw(): void {
    const { model, position: o, turn } = this.vehicle;
    if (!turn) return;
    if (this.coaches.length > 1) {
      const back = { x: -turn.x, y: -turn.y, z: -turn.z, w: turn.w };
      for (const [i, c] of this.coaches.entries()) {
        const node = model.node(c.car.node), s = this.shown(i);
        if (!node) continue;
        rotate(back, s.x - o.x, s.y - o.y, s.z - o.z, P);
        node.position.set(P.x, P.y, P.z);
        const q = s.q, b = back;
        node.quaternion.set(b.w * q.x + b.x * q.w + b.y * q.z - b.z * q.y, b.w * q.y - b.x * q.z + b.y * q.w + b.z * q.x, b.w * q.z + b.x * q.y - b.y * q.x + b.z * q.w, b.w * q.w - b.x * q.x - b.y * q.y - b.z * q.z);
      }
    }
    if (this.#doorsDrawn === this.doors) return;
    this.#doorsDrawn = this.doors;
    const k = this.doors * this.doors * (3 - 2 * this.doors), side = this.doorSide * this.sense;
    for (const c of this.coaches) for (const d of c.doors) for (const l of d.leaves) {
      const node = model.node(l.node);
      if (!node) continue;
      let rest = this.#rest.get(l.node);
      if (!rest) this.#rest.set(l.node, (rest = [node.position.x, node.position.y, node.position.z]));
      const open = d.side === side ? k : 0;
      node.position.set(rest[0] + l.slide[0] * open, rest[1] + l.slide[1] * open, rest[2] + l.slide[2] * open);
    }
  }

  /** Bodies to stand on, only while the player is near. */
  solid(physics: PhysicsService, on: boolean): boolean {
    if (on === this.decks.length > 0) return false;
    if (on) {
      this.decks = this.coaches.map((c, i) => new Deck(physics, this.vehicle, c, this.#now[i]!, () => this.shown(i)));
      for (const d of this.decks) d.openDoors(this.doors > 0.45 ? this.doorSide * this.sense : 0);
    } else {
      for (const d of this.decks) d.dispose();
      this.decks = [];
    }
    return true;
  }

  /** The driver walks to the other cab: nobody sees a difference, because the ends are alike. */
  turnRound(): void {
    if (this.sense > 0) return;
    this.sense = 1;
    this.#fresh = true;
    this.#doorsDrawn = -1;
    this.step(1 / 60);
  }

  dispose(): void {
    for (const d of this.decks) d.dispose();
    this.decks = [];
  }
}

const A: TrackPoint = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, B: TrackPoint = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 }, P: Point3 = { x: 0, y: 0, z: 0 };

function copyPose(to: CarPose, from: CarPose): void {
  to.x = from.x;
  to.y = from.y;
  to.z = from.z;
  to.yaw = from.yaw;
  Object.assign(to.q, from.q);
}
