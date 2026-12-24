/** Two that meet: the way to each other, a hand to sniff, gestures that follow one another, and a soft goodbye. */
import { angleDelta, clamp, damp, dampAngle, lerp, smoothstep, type SeededRng } from '@core';
import { calm, CLIP_OF, type Feel, type Posture } from '@kit/animal/live/feel.ts';
import type { LiveBeast } from '@kit/animal/live/live-beast.ts';
import { BEAST } from '@kit/animal/rig/bones.ts';
import { sample } from '@kit/animal/shape/curve.ts';
import { BEASTS } from '@kit/animal/shape/beast.ts';
import { clipRows, motionRow } from '@kit/animal/index.ts';
import type { Creature } from '../life/creature.ts';
import { GAITS, gaitClip } from '../life/moving.ts';
import { GESTURES, touch, type Gesture, type Touch, type Turn } from './gestures.ts';
import { Arrival, before, beside, Detour, PIVOT, SPAN, stanceFor, type Stance, type Standing } from './place.ts';
import { Stroker, type Reach } from './stroker.ts';

export interface Floor {
  ground(x: number, z: number, from: number): number;
  /** Can somebody stand at b who comes from a? */
  free(a: Readonly<Standing>, b: Readonly<Standing>): boolean;
}

export type Phase = 'meet' | 'down' | 'sniff' | 'love' | 'up' | 'done';

/** Speed of the last steps, metres per second. */
const WALK = 1.25;
const DOWN = 0.75, UP = 0.75, SNIFF = 0.75, CHANGE = 0.85, ROUND = 1.7;
/** Seconds in which the hand goes from one gesture to the next. */
const OVER = 0.42;
/** Gestures without another press of the key. */
const FIRST = 3;
/** Metres between the palm and the tips of the fur, which are the surface of the mesh. */
const FUR = 0.0005;

const POSTURE: Partial<Record<string, Posture>> = { sit: 'sit', groom: 'sit', scratch: 'sit', lie: 'lie', sleep: 'lie', side: 'side', crouch: 'lie' };

/** Length of the back from the hip to each place on the trunk: hands move in metres. */
function ruler(kind: 'cat' | 'dog'): { metres(s: number): number; place(m: number): number } {
  const { trunk } = BEASTS[kind]!, table = [0];
  for (let i = 1; i <= 68; i++) {
    const a = sample(trunk, (i - 1) / 4), b = sample(trunk, i / 4);
    table.push(table[i - 1]! + Math.hypot(b[0]! - a[0]!, b[1]! + b[3]! - a[1]! - a[3]!));
  }
  const metres = (s: number): number => {
    const i = Math.min(Math.floor(s * 4), 67);
    return lerp(table[i]!, table[i + 1]!, s * 4 - i);
  };
  return {
    metres,
    place(m) {
      let i = 0;
      while (i < 67 && table[i + 1]! < m) i++;
      return (i + clamp((m - table[i]!) / (table[i + 1]! - table[i]!), 0, 1)) / 4;
    },
  };
}
const RULERS = { cat: ruler('cat'), dog: ruler('dog') };

export class Session {
  phase: Phase = 'meet';
  readonly animal: Creature;
  readonly kind: 'cat' | 'dog';
  readonly live: LiveBeast;
  readonly stroker = new Stroker();
  /** The body of the person; `clip` = what it should do now. */
  readonly person: Standing;
  clip: 'walk' | 'idle' | Stance = 'idle';
  /** Share of the live pose in the picture of the animal. */
  weight = 0;
  side: 1 | -1;
  posture: Posture;
  gesture: Gesture | null = null;
  /** How much it likes this right now, 0..1: the purr. */
  joy = 0;
  /** It was the animal that had enough. */
  enough = false;
  /** Right hand on the fur, not on its way. */
  touching = false;
  /** Tests and pictures: only these gestures. */
  only: string | null = null;
  readonly #floor: Floor;
  readonly #rng: SeededRng;
  readonly #feel = calm();
  readonly #wish = calm();
  readonly #hand = touch();
  readonly #turn: Turn;
  readonly #out = new Float64Array(6);
  readonly #left = new Float64Array(6);
  readonly #from = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, fx: 0, fy: 0, fz: -1, tips: 0 };
  readonly #still: boolean;
  readonly #feeds: boolean;
  readonly #stance: Stance;
  readonly #goal: Standing;
  readonly #way: Detour | null;
  readonly #comes: Arrival | null;
  readonly #comesTo: Standing | null;
  /** Going round to offer the other side. */
  #round: { t: number; from: Standing; to: Standing; way: Arrival } | null = null;
  #walked = 0;
  #came = 0;
  #time = 0;
  #clock = 0;
  #over = 1;
  #count = 0;
  #more = FIRST;
  #patience: number;
  #lowFor = 0;

  constructor(animal: Creature, live: LiveBeast, person: Readonly<Standing>, floor: Floor, rng: SeededRng, opts: { still?: boolean; feeds?: boolean } = {}) {
    this.animal = animal;
    this.kind = animal.species === 'dog' ? 'dog' : 'cat';
    this.live = live;
    this.person = { ...person };
    this.#floor = floor;
    this.#rng = rng;
    this.#still = opts.still ?? false;
    this.#feeds = opts.feeds ?? false;
    this.posture = POSTURE[animal.clip] ?? 'stand';
    this.#patience = this.kind === 'cat' ? 14 + 40 * animal.trust : 200;
    const p = animal.position, place: Standing = { x: p.x, y: p.y, z: p.z, yaw: animal.yaw }, dx = person.x - p.x, dz = person.z - p.z, distance = Math.hypot(dx, dz);
    const right = dx * Math.cos(place.yaw) - dz * Math.sin(place.yaw), here: 1 | -1 = right > 0 ? 1 : -1, scale = animal.scale;
    const high = p.y - floor.ground(person.x, person.z, person.y + 0.5), back = (this.kind === 'cat' ? 0.24 : 0.62) * scale * (this.posture === 'stand' || this.posture === 'sit' ? 1 : 0.5);
    this.#stance = stanceFor(high + back);
    const comes = !this.#still && this.posture === 'stand' && animal.perch === null && distance > 0.8 && (this.kind === 'dog' || animal.trust > 0.4 || animal.friend > 0);
    this.side = here;
    this.#way = null;
    this.#comes = null;
    this.#comesTo = null;
    if (comes) {
      // The person turns to it and goes down; it comes and stands across.
      const yaw = Math.atan2(dx, dz), stay = { x: person.x, y: person.y, z: person.z, yaw };
      // Rather with its head on the right of the person: there it looks into the camera.
      const detour = (u: { s: 1 | -1; at: Standing }): number => Math.abs(angleDelta(place.yaw, u.at.yaw)) - 0.9 * u.s;
      const [a, b] = ([1, -1] as const).map((s) => ({ s, at: before(this.kind, scale, stay, s) })).sort((u, v) => detour(u) - detour(v));
      const pick = floor.free(place, a!.at) ? a! : b!;
      this.side = pick.s;
      this.#goal = stay;
      this.#comesTo = pick.at;
      this.#comes = new Arrival(place, pick.at);
    } else {
      const spots = ([here, -here] as Array<1 | -1>).map((s) => ({ s, at: beside(this.kind, scale, place, s) })).filter(({ at }) => animal.perch === null && !this.#still && floor.free(person, at) && Math.abs(floor.ground(at.x, at.z, person.y + 0.6) - person.y) < 0.5);
      if (spots[0]) {
        this.side = spots[0].s;
        this.#goal = spots[0].at;
      } else {
        // On a wall or a sofa: from where the person stands, as near as the way is free.
        const wanted = 0.56, yaw = Math.atan2(dx, dz), near = { x: p.x + (dx / distance) * wanted, y: person.y, z: p.z + (dz / distance) * wanted, yaw };
        for (let k = 0; k < 6 && distance > wanted && !floor.free(person, near); k++) {
          near.x += (person.x - near.x) * 0.3;
          near.z += (person.z - near.z) * 0.3;
        }
        this.#goal = distance > wanted ? near : { ...person, yaw };
      }
      this.#way = new Detour(p, person, this.#goal);
    }
    this.#turn = { t: 0, seconds: 1, beat: 1, dice: [0, 0, 0], side: this.side, head: 12, tail: 3, way: (a, b, k) => { const r = RULERS[this.kind]; return r.place(lerp(r.metres(a), r.metres(b), k)); } };
  }

  /** Where the hand is on the body. */
  get at(): Readonly<Touch> {
    return this.#hand;
  }

  /** The key again: a little longer. */
  goOn(): void {
    this.#more = Math.max(this.#more, 2);
  }

  /** The person has to go. */
  stop(): void {
    if (this.phase === 'up' || this.phase === 'done') return;
    // Still on the way: nothing to stand up from.
    this.#time = this.phase === 'meet' ? UP * 0.6 : 0;
    this.phase = 'up';
    this.clip = 'idle';
    this.animal.clip = CLIP_OF[this.posture];
  }

  update(dt: number): void {
    if (this.phase === 'done') return;
    this.#clock += dt;
    this.#time += dt;
    const { animal: c } = this;
    c.mode = 'petted';
    c.timer = 1;
    if (this.phase === 'meet') this.#meet(dt);
    this.#arrive(dt);
    this.#circle(dt);
    if (this.phase === 'down' && this.#time > DOWN && this.#came >= 1) this.#enter('sniff');
    if (this.phase === 'sniff' && this.#time > SNIFF) {
      this.#enter('love');
      this.#next();
    }
    if (this.phase === 'love') this.#love(dt);
    if (this.phase === 'up' && this.#time > UP) this.phase = 'done';
    this.#body(dt);
    this.#hands(dt);
  }

  #enter(phase: Phase): void {
    this.phase = phase;
    this.#time = 0;
  }

  /** The last steps, around the animal and not over it. */
  #meet(dt: number): void {
    const p = this.person, g = this.#goal, way = this.#way, length = way?.length ?? 0;
    this.animal.watching = this.stroker.look.on ? null : { x: p.x, y: p.y + 1.4, z: p.z };
    if (way && this.#walked < length) {
      const left = length - this.#walked, x = p.x, z = p.z;
      this.#walked = Math.min(length, this.#walked + Math.min(WALK, 0.35 + left * 2.5, 0.4 + this.#time * 4) * dt);
      way.at(length > 0.01 ? this.#walked / length : 1, p);
      if (length > 0.2) {
        this.clip = 'walk';
        const heading = Math.atan2(-(p.x - x), -(p.z - z));
        p.yaw = dampAngle(p.yaw, left > 0.35 ? heading : g.yaw, 9, dt);
      }
    } else {
      this.clip = 'idle';
      p.yaw = dampAngle(p.yaw, g.yaw, 10, dt);
    }
    p.y = damp(p.y, this.#floor.ground(p.x, p.z, p.y + 0.5), 16, dt);
    if (this.#walked >= length - 0.02 && Math.abs(angleDelta(p.yaw, g.yaw)) < 0.5) {
      this.clip = this.#stance;
      this.#enter('down');
    }
  }

  /** The animal that comes: tail up, along the shin, and stands across. */
  #arrive(dt: number): void {
    const way = this.#comes, c = this.animal;
    if (this.phase !== 'meet') this.person.yaw = dampAngle(this.person.yaw, this.#goal.yaw, 8, dt);
    if (!way || this.#came >= 1) {
      this.#came = 1;
      return;
    }
    if (this.phase === 'up') return;
    const g = GAITS[this.kind], left = (1 - this.#came) * way.length, speed = Math.min(g.trot * 0.8, g.walk * 0.55 + left * 1.6, 0.3 + this.#time * 3) * c.scale;
    this.#came = Math.min(1, this.#came + (speed * dt) / way.length);
    const spot = { x: 0, z: 0, yaw: c.yaw };
    way.at(this.#came, spot);
    this.#walkAnimal(spot, speed, dt);
    if (this.#came >= 1) {
      c.velocity.x = c.velocity.z = 0;
      c.play('stand', 0.3);
    }
  }

  #walkAnimal(to: { x: number; z: number; yaw: number }, speed: number, dt: number): void {
    const c = this.animal, reach = c.def.radius * c.scale, s = Math.sin(to.yaw) * reach, k = Math.cos(to.yaw) * reach, ground = (x: number, z: number): number => this.#floor.ground(x, z, c.position.y + 0.5);
    c.position.x = to.x;
    c.position.z = to.z;
    c.yaw = dampAngle(c.yaw, to.yaw, 12, dt);
    const front = ground(to.x - s, to.z - k), back = ground(to.x + s, to.z + k);
    c.position.y = damp(c.position.y, (front + back) / 2, 16, dt);
    c.pitch = damp(c.pitch, clamp(Math.atan2(front - back, reach * 2), -0.6, 0.6), 9, dt);
    c.velocity.x = -Math.sin(c.yaw) * speed;
    c.velocity.z = -Math.cos(c.yaw) * speed;
    c.play(gaitClip(c, speed), 0.2);
  }

  #circle(dt: number): void {
    const r = this.#round, c = this.animal;
    if (!r) return;
    r.t += dt / ROUND;
    const k = smoothstep(0, 1, r.t), spot = { x: 0, z: 0, yaw: c.yaw };
    r.way.at(k, spot);
    this.#walkAnimal(spot, 0.4 * c.scale, dt);
    if (r.t < 1) return;
    c.velocity.x = c.velocity.z = 0;
    c.yaw = r.to.yaw;
    c.play('stand', 0.3);
    this.#round = null;
    this.side = -this.side as 1 | -1;
    this.#next();
  }

  /* ---------------------------------------------------------------- gestures */

  #love(dt: number): void {
    this.joy = damp(this.joy, this.touching ? 1 : 0.55, 1.2, dt);
    if (this.#round) return;
    if (this.#lowFor > 0) {
      this.#lowFor -= dt;
      return;
    }
    const g = this.#turn;
    g.t += dt;
    if (g.t < g.seconds) return;
    this.#count++;
    if (this.#count >= this.#more) return this.stop();
    if (this.#clock > this.#patience) {
      this.enough = true;
      return this.stop();
    }
    if (!this.only && this.#changes()) return;
    this.#next();
  }

  /** What the animal makes of it: sits, lies down, rolls over, offers the other side. */
  #changes(): boolean {
    const { posture: p } = this, rng = this.#rng, t = Math.max(this.animal.trust, this.animal.friend > 0 ? 0.6 : 0);
    if (this.kind === 'cat') {
      if (p === 'stand') {
        if (!this.#still && this.#comesOrWalks && rng.chance(0.35)) return this.#goRound();
        if (rng.chance(0.3)) return this.become(t > 0.6 && rng.chance(0.5) ? 'lie' : 'sit');
      } else if (p === 'sit' && rng.chance(0.35)) return this.become(t > 0.5 ? 'lie' : 'stand');
      else if (p === 'lie' && t > 0.55 && rng.chance(0.5)) return this.become('side');
      else if (p === 'side' && rng.chance(0.5)) return this.become('lie');
    } else if (p === 'stand' || p === 'sit') {
      if (t > 0.35 && rng.chance(0.35)) return this.become('back');
      if (rng.chance(0.3)) return this.become(p === 'stand' ? 'sit' : 'stand');
    } else if (p === 'back' && rng.chance(0.4)) return this.become('sit');
    else if (p === 'lie' && rng.chance(0.5)) return this.become('back');
    return false;
  }

  /** On a wall there is no room to go round. */
  get #comesOrWalks(): boolean {
    return this.animal.perch === null;
  }

  /** Another posture; the hand waits above the back meanwhile. */
  become(posture: Posture, seconds = CHANGE): true {
    this.posture = posture;
    this.live.change(seconds);
    this.#next();
    this.#lowFor = seconds * 0.8;
    return true;
  }

  #goRound(): true {
    const c = this.animal, from = { ...c.position, yaw: c.yaw }, to = before(this.kind, c.scale, this.person, -this.side as 1 | -1);
    this.#round = { t: 0, from, to, way: new Arrival(from, to) };
    this.gesture = null;
    this.#leave();
    return true;
  }

  /** The hand remembers where it was. */
  #leave(): void {
    const r = this.stroker.right;
    Object.assign(this.#from, { x: r.x + r.nx * r.gap, y: r.y + r.ny * r.gap, z: r.z + r.nz * r.gap, nx: r.nx, ny: r.ny, nz: r.nz, fx: r.fx, fy: r.fy, fz: r.fz, tips: r.tips });
    this.#over = 0;
  }

  #next(): void {
    const rng = this.#rng, trust = Math.max(this.animal.trust, this.animal.friend > 0 ? 0.6 : 0);
    this.#measure();
    const { head, tail } = this.#turn;
    const list = GESTURES.filter((g) => g.who === this.kind && (this.only ? g.id === this.only : g.postures.includes(this.posture) && (g.trust ?? 0) <= trust && g !== this.gesture && (g.needs > 6.5 ? g.needs <= head : g.needs >= tail)));
    let pick = this.#count === 0 && !this.only ? (this.#feeds ? GESTURES.find((g) => g.id === 'feed' && g.who === this.kind) : list.find((g) => g.id === 'long')) : undefined, left = rng.next() * list.reduce((n, g) => n + g.weight, 0);
    pick ??= list.find((g) => (left -= g.weight) < 0) ?? list[0] ?? this.gesture ?? GESTURES.find((g) => g.who === this.kind)!;
    this.gesture = pick;
    const t = this.#turn;
    t.t = 0;
    t.seconds = rng.range(...pick.seconds);
    t.beat = rng.range(...pick.beat);
    t.dice = [rng.next(), rng.next(), rng.next()];
    t.side = this.side;
    this.#leave();
  }

  /** The part of the body that arm and back can reach from here. */
  #measure(): void {
    const p = this.person, out = this.#out, t = this.#turn, y = p.y + PIVOT[this.#stance];
    let head = 0, tail = 17;
    for (let s = 2; s <= 13.5; s += 0.5) {
      this.live.surface(s, 0.2 * this.side, out);
      if (Math.hypot(out[0]! - p.x, out[1]! - y, out[2]! - p.z) > SPAN) continue;
      head = Math.max(head, s);
      tail = Math.min(tail, s);
    }
    t.head = head || 9;
    t.tail = Math.min(tail, t.head);
  }

  /* ---------------------------------------------------------------- the two bodies */

  #body(dt: number): void {
    const c = this.animal, w = this.#wish, f = this.#feel, busy = this.phase === 'love' && this.gesture && !this.#round;
    for (const k in w) w[k as keyof Feel] = 0;
    if (busy) {
      // Before the hand arrives nothing is felt.
      this.#turn.side = this.side;
      this.gesture!.run(this.#turn, this.#hand, w);
      if (this.#over < 0.75 && !this.gesture!.at) w.push = w.arch = w.rump = 0;
    } else if (this.phase === 'sniff' || this.phase === 'down') {
      w.sniff = this.phase === 'sniff' ? smoothstep(0, 0.3, this.#time) * (1 - smoothstep(0.55, SNIFF, this.#time)) * (this.posture === 'stand' || this.posture === 'sit' ? 1 : 0.3) : 0;
      w.turn = -this.side * 0.55;
      w.tail = 0.6;
      w.wag = 0.8;
    }
    for (const k in f) f[k as keyof Feel] = damp(f[k as keyof Feel], w[k as keyof Feel], k === 'paw' ? 9 : 7, dt);
    const live = this.phase !== 'up' && this.phase !== 'done' && this.#came >= 1 && !this.#round && (this.phase !== 'meet' || this.#still);
    this.weight = clamp(this.weight + (live ? dt / 0.45 : -dt / 0.4), 0, 1);
    if (this.phase !== 'meet') c.watching = null;
    c.shut = this.kind === 'cat' && this.phase === 'love' && !this.#round && (this.touching || this.#over < 1);
    const { family } = c.def, row = motionRow(c.species, c.clip, c.phase), blend = c.fade * c.fade * (3 - 2 * c.fade), oldRow = blend > 0 ? motionRow(c.species, c.oldClip, c.oldPhase) : row, k = smoothstep(0, 1, this.weight);
    clipRows(family, c.clip);
    this.live.pose(dt, { row, oldRow, blend }, this.posture, f, this.#clock, this.side, k);
    this.live.place({ x: c.position.x, y: c.position.y, z: c.position.z, yaw: c.yaw, pitch: c.pitch, roll: c.roll, scale: c.scale, lookYaw: c.lookYaw, lookPitch: c.lookPitch });
  }

  #hands(dt: number): void {
    const s = this.stroker, r = s.right, l = s.left, p = this.person, out = this.#out, c = this.animal, h = this.#hand, g = this.gesture, love = this.phase === 'love';
    const down = this.phase === 'down' || this.phase === 'sniff' || love, held = this.phase === 'sniff' || (this.phase === 'down' && this.#time > 0.35 && this.#came > 0.6);
    Object.assign(s.stand, p);
    s.weight = clamp(s.weight + (down ? dt / 0.6 : -dt / 0.5), 0, 1);
    s.fur = this.weight > 0.5 ? this.#fur : null;
    this.live.surface(14, 0, out);
    s.look.on = this.phase !== 'up';
    s.look.x = damp(s.look.x || out[0]!, out[0]!, 8, dt);
    s.look.y = damp(s.look.y || out[1]!, out[1]!, 8, dt);
    s.look.z = damp(s.look.z || out[2]!, out[2]!, 8, dt);
    r.weight = clamp(r.weight + (held || love ? dt / 0.4 : -dt / 0.35), 0, 1);
    const both = love && g?.both && this.#over > 0.3 && !this.#round;
    l.weight = clamp(l.weight + (both ? dt / 0.35 : -dt / 0.35), 0, 1);
    if (this.phase === 'up') return;

    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), ax = -Math.sin(p.yaw), az = -Math.cos(p.yaw), lx = az, lz = -ax, round = this.#round !== null;
    this.#over = Math.min(1, this.#over + dt / OVER);
    let lift = h.lift, tips = h.tips, inward = h.inward;
    if (!love || round || this.#lowFor > 0 || !g) {
      // Held out, or waiting above the back.
      const wait = love ? 0.13 : 0;
      this.live.surface(love ? 8 : 16.6, love ? 0.4 * this.side : 0, out);
      if (!love) {
        // Before the nose, the back of the fingers up.
        r.x = out[0]! + fx * 0.075 - ax * 0.05;
        r.y = out[1]! - 0.02;
        r.z = out[2]! + fz * 0.075 - az * 0.05;
        this.#aim(r, 0, 1, 0, ax, 0, az, 0.2, 0);
        r.loose = true;
        this.touching = false;
        return;
      }
      lift = wait;
      tips = 0;
      inward = 0.3;
    } else if (g.at === 'paw') {
      this.live.joint(this.side > 0 ? BEAST['toes.r'] : BEAST['toes.l'], out);
      r.x = out[0]!;
      r.y = out[1]! - 0.036 * c.scale;
      r.z = out[2]!;
      this.#aim(r, 0, -1, 0, ax, 0, az, 0, 0);
      r.loose = true;
      this.#blend(r, 0);
      this.touching = false;
      return;
    } else if (g.at === 'nose') {
      this.live.surface(16.7, 0, out);
      // The open palm, just under the mouth.
      const size = this.kind === 'dog' ? 0.075 : 0.035;
      r.x = out[0]! + fx * 0.02 - ax * 0.02;
      r.y = out[1]! - size;
      r.z = out[2]! + fz * 0.02 - az * 0.02;
      this.#aim(r, 0.3 * fx, -0.95, 0.3 * fz, ax * 0.8 + lx * 0.2, 0, az * 0.8 + lz * 0.2, 0, 0);
      this.#blend(r, 0);
      this.touching = false;
      return;
    } else {
      this.live.surface(h.s, g.both ? -h.angle : h.angle * this.side, out);
      if (g.both) {
        this.live.surface(h.s, h.angle, this.#left);
        this.#lay(l, this.#left, ax, az, h.tips, FUR);
      }
    }
    // The hand continues the line of the forearm, turned in a little.
    const bx = out[0]! - p.x - ax * 0.15 + lx * 0.16, bz = out[2]! - p.z - az * 0.15 + lz * 0.16, b = (1 - inward * 0.6) / (Math.hypot(bx, bz) || 1);
    this.#lay(r, out, bx * b + lx * inward * 0.6, bz * b + lz * inward * 0.6, tips, FUR + lift);
    this.#blend(r, 0.055);
    this.touching = love && !round && this.#over >= 1 && lift < 0.001 && this.#lowFor <= 0 && r.weight >= 1;
    if (this.#lowFor > 0) this.#over = Math.min(this.#over, 0.35);
  }

  #lay(r: Reach, at: Float64Array, fx: number, fz: number, tips: number, gap: number): void {
    r.x = at[0]!;
    r.y = at[1]!;
    r.z = at[2]!;
    this.#aim(r, at[3]!, at[4]!, at[5]!, fx, 0, fz, tips, gap);
  }

  #aim(r: Reach, nx: number, ny: number, nz: number, fx: number, fy: number, fz: number, tips: number, gap: number): void {
    r.nx = nx;
    r.ny = ny;
    r.nz = nz;
    r.fx = fx;
    r.fy = fy;
    r.fz = fz;
    r.tips = tips;
    r.gap = gap;
    r.loose = false;
  }

  /** On its way from the last gesture, in a small arc. */
  #blend(r: Reach, arc: number): void {
    if (this.#over >= 1) return;
    const k = smoothstep(0, 1, this.#over), a = this.#from, mix = (u: number, v: number): number => u + (v - u) * k, up = arc * Math.sin(Math.PI * this.#over), gap = r.gap * k + up;
    r.x = mix(a.x, r.x);
    r.y = mix(a.y, r.y);
    r.z = mix(a.z, r.z);
    r.nx = mix(a.nx, r.nx);
    r.ny = mix(a.ny, r.ny);
    r.nz = mix(a.nz, r.nz);
    const n = 1 / (Math.hypot(r.nx, r.ny, r.nz) || 1);
    r.nx *= n;
    r.ny *= n;
    r.nz *= n;
    r.fx = mix(a.fx, r.fx);
    r.fy = mix(a.fy, r.fy);
    r.fz = mix(a.fz, r.fz);
    r.tips = mix(a.tips, r.tips);
    r.gap = gap;
  }

  readonly #fur = (x: number, y: number, z: number): number => this.live.distance(x, y, z);
}
