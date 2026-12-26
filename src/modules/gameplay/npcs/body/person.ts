import type { AnimationId, CharacterArchetype, CharacterHandle, DamageInfo, LocalText, Npc, NpcCommand, Point3 } from '@contracts';
import '@contracts/ext/characters.ts';
import { SeededRng } from '@core';
import type { Course } from '../nav/routes.ts';
import type { Step } from '../nav/path.ts';
import type { Task } from '../mind/task.ts';
import type { Party } from './party.ts';

/** What a person does to others; the crowd fills it in. */
export interface Voice {
  say(who: Person, text: LocalText, seconds: number): void;
  hurt(who: Person, info: DamageInfo): void;
  order(who: Person, command: NpcCommand | null): void;
}

/** Somebody in the street: body, place, what they are doing. Thinking happens in `mind/`, walking in `movement.ts`. */
export class Person implements Npc {
  readonly kind = 'npc' as const;
  id = 0;
  readonly archetype: string;
  readonly kin: CharacterArchetype;
  readonly handle: CharacterHandle;
  readonly position: Point3;
  readonly velocity: Point3 = { x: 0, y: 0, z: 0 };
  readonly radius = 0.28;
  readonly tags: Set<string>;
  readonly rng: SeededRng;
  alive = true;
  health = 100;
  yaw = 0;

  /** Metres per second when nothing presses; 0 = hands are on the wheel elsewhere. */
  stride: number;
  /** Wanted speed right now. */
  pace = 0;
  path: Step[] = [];
  next = 0;
  /** Asked for a way that has not been found yet. */
  course: Course | null = null;
  /** Where to look while standing. */
  facing: number | null = null;
  /** Thrown by a car or an explosion. */
  flying = false;
  /** Seconds this one has waited at a kerb, and seconds without getting on. */
  waited = 0;
  stuck = 0;
  /** Times in a row that a way was blocked by something. */
  jams = 0;
  /** Sideways push of an evasive jump, metres per second, and the seconds it lasts. */
  dodgeX = 0;
  dodgeZ = 0;
  dodge = 0;

  task: Task | null = null;
  readonly later: Task[] = [];
  party: Party | null = null;
  /** 0 = calm, 1 = out of their mind. */
  fear = 0;
  /** Patience with the player: pushes count. */
  anger = 0;
  /** Time of the last words, and of the last look at the player. */
  spoke = -1e9;
  noticed = -1e9;
  /** Bag, umbrella, phone: what the hands go back to. */
  carries: string | null = null;
  umbrella = false;
  /** Has noticed that it rains. */
  wet = false;
  /** Stays although nobody looks: missions, shops, interiors. */
  persistent = false;
  /** Stands still for ever where it was put; the pavement does not matter to it. */
  fixed = false;
  /** Metres to the eye, filled in by the crowd; seconds until the next thought and the next step. */
  distance = 0;
  thinkIn = 0;
  steerIn = 0;
  sinceThought = 0;
  sinceSteer = 0;
  /** Seconds the body has not moved yet. */
  owed = 0;
  born = 0;
  readonly #voice: Voice;
  #animation: AnimationId | '' = '';
  #speed = -1;
  #held: string | null | undefined;

  constructor(kin: CharacterArchetype, handle: CharacterHandle, seed: number, voice: Voice, tags: readonly string[] = []) {
    this.kin = kin;
    this.archetype = kin.id;
    this.handle = handle;
    this.position = handle.position;
    this.rng = new SeededRng(seed);
    this.#voice = voice;
    this.tags = new Set([...(kin.tags ?? []), kin.id, handle.look.age, handle.look.sex, ...tags]);
    const { age } = handle.look;
    this.stride = kin.walkSpeed * (age === 'elder' ? 0.72 : age === 'child' ? 0.95 : 1) * this.rng.range(0.9, 1.12);
    this.thinkIn = this.rng.next() * 0.2;
  }

  get moving(): boolean {
    return Math.hypot(this.velocity.x, this.velocity.z) > 0.15;
  }

  get arrived(): boolean {
    return this.next >= this.path.length;
  }

  stop(): void {
    this.path = [];
    this.next = 0;
    this.pace = 0;
  }

  /** Animation of the whole body; asking for the same one again costs nothing. */
  pose(animation: AnimationId, opts?: { speed?: number; once?: boolean; fade?: number }): void {
    const speed = opts?.speed ?? 1;
    if (this.#animation === animation && !opts?.once && Math.abs(speed - this.#speed) < 0.06) return;
    this.#animation = animation;
    this.#speed = speed;
    this.handle.play(animation, opts);
  }

  /** Walks, runs or stands, as fast as the feet really move. */
  gait(metresPerSecond: number): void {
    const v = metresPerSecond;
    if (v < 0.12) this.pose('idle');
    else if (v < 2.1) this.pose('walk', { speed: v / 1.35 });
    else if (v < 5) this.pose('run', { speed: v / 3.4 });
    else this.pose('sprint', { speed: v / 6.6 });
  }

  /** Arms only, on top of walking or standing. */
  gesture(animation: AnimationId, once = false): void {
    this.handle.play(animation, { upperBody: true, once });
  }

  hold(prop: string | null): void {
    if (this.#held === prop) return;
    this.#held = prop;
    this.handle.hold(prop);
  }

  /** Back to the bag or the umbrella. */
  empty(): void {
    this.hold(this.umbrella ? 'umbrella' : this.carries);
  }

  turnTo(x: number, z: number): void {
    this.facing = Math.atan2(this.position.x - x, this.position.z - z);
  }

  far(x: number, z: number): number {
    return Math.hypot(this.position.x - x, this.position.z - z);
  }

  say(text: LocalText, seconds = 3): void {
    this.#voice.say(this, text, seconds);
  }

  damage(info: DamageInfo): void {
    if (this.alive) this.#voice.hurt(this, info);
  }

  command(cmd: NpcCommand): void {
    if (this.alive) this.#voice.order(this, cmd);
  }

  release(): void {
    this.#voice.order(this, null);
  }
}
