import type { DamageInfo, Point3 } from '@contracts';
import type { Animal, AnimalKind } from '@contracts/ext/animals.ts';
import { angleDelta, clamp, SeededRng } from '@core';
import type { LiveBeast } from '@kit/animal/live/live-beast.ts';
import { clipRows, coatLayer, SPECIES, type ClipId, type SpeciesDef } from '@kit/animal/index.ts';

/** A jump in progress, see `beginLeap`. */
export interface Leap { x: number; y: number; z: number; t: number; seconds: number; rise: number }

/** Something a brain keeps between two thoughts. Every brain writes its own modes. */
export type Mode =
  | 'rest' | 'idle' | 'stroll' | 'approach' | 'flee' | 'eat' | 'petted' | 'follow' | 'perched' | 'climb' | 'chase'
  | 'fly' | 'dive' | 'land' | 'escort' | 'float' | 'gone';

/** One living animal: where it is, what it does with its body, what it has in mind. The brain decides, `advance` moves the picture. */
export class Creature implements Animal {
  id = 0;
  readonly kind = 'animal';
  readonly species: AnimalKind;
  readonly def: SpeciesDef;
  readonly coat: string;
  /** Layer of the coat picture. */
  readonly layer: number;
  readonly scale: number;
  readonly radius: number;
  readonly tags: ReadonlySet<string>;
  readonly persistent: boolean;
  /** Lives in a room and stays where it lies. */
  readonly house: boolean;
  readonly rng: SeededRng;
  /** 0 = shy, 1 = everybody's friend. */
  readonly trust: number;
  /** Its place in a crowd or a flock, each -1..1. */
  readonly quirk: readonly [number, number, number];
  readonly position: Point3;
  readonly velocity: Point3 = { x: 0, y: 0, z: 0 };
  yaw = 0;
  pitch = 0;
  roll = 0;
  alive = true;

  // The body.
  clip: ClipId = 'stand';
  oldClip: ClipId = 'stand';
  phase = 0;
  oldPhase = 0;
  /** Share of the old clip, falls to 0. */
  fade = 0;
  #fadeSpeed = 1;
  /** Cycles per second of a clip that is not driven by the ground speed. */
  rate = 1;
  eyes = 0;
  shut = false;
  #blink = 0;
  lookYaw = 0;
  lookPitch = 0;
  /** What the head turns to. */
  watching: Point3 | null = null;

  /** Bones from the main thread while a hand is on it. */
  live: LiveBeast | null = null;

  // The mind.
  mode: Mode = 'idle';
  /** Seconds left in the mode, or until the next idea. */
  timer = 0;
  /** Seconds until the brain runs again. */
  think = 0;
  readonly goal: Point3 = { x: 0, y: 0, z: 0 };
  readonly home: Point3;
  /** Seconds since the last step. */
  still = 0;
  /** Wanted ground or air speed. */
  pace = 0;
  /** Jump in progress. */
  jump: Leap | null = null;
  /** Who gave food or harm: followed, watched or avoided. */
  whom: Point3 | null = null;
  /** Stands on something other than the ground: bonnet, roof, wall. */
  perch: number | null = null;
  /** Gives back a claimed seat. */
  release: (() => void) | null = null;
  /** Game time until which it remembers a kindness, and until which it is not hungry. */
  friend = 0;
  full = 0;
  /** Time of the last sound, so nobody barks without end. */
  voiced = -99;
  /** Metres to the player, refreshed with every thought. */
  distance = 0;
  /** Seconds not lived yet: far animals catch up a few times a second. */
  owed = 0;
  #photo: number;
  readonly #harm: (c: Creature, info: DamageInfo) => void;

  constructor(species: AnimalKind, at: Point3, seed: number, opts: { persistent?: boolean; house?: boolean; harm?: (c: Creature, info: DamageInfo) => void } = {}) {
    this.species = species;
    this.def = SPECIES[species];
    this.rng = new SeededRng(`${species}:${seed}`);
    const coat = pickCoat(this.def, this.rng), size = this.def.coats[coat]!.size ?? [0.95, 1.05];
    this.coat = this.def.coats[coat]!.id;
    this.layer = coatLayer(species, coat);
    this.scale = this.rng.range(size[0], size[1]);
    this.radius = this.def.radius * this.scale;
    this.tags = new Set([species, this.coat]);
    this.persistent = opts.persistent ?? false;
    this.house = opts.house ?? false;
    this.trust = this.house ? this.rng.range(0.6, 1) : this.rng.next();
    this.quirk = [this.rng.range(-1, 1), this.rng.range(-1, 1), this.rng.range(-1, 1)];
    this.position = { x: at.x, y: at.y, z: at.z };
    this.home = { ...this.position };
    this.yaw = this.rng.range(-Math.PI, Math.PI);
    this.phase = this.rng.next();
    this.think = this.rng.next() * 0.3;
    this.#photo = species === 'dolphin' ? 0.8 : this.coat === 'white' ? 0.35 : this.coat === 'tortoiseshell' ? 0.2 : species === 'cat' ? 0.12 : species === 'dog' || species === 'gull' ? 0.08 : 0.05;
    this.#harm = opts.harm ?? ((): void => {});
  }

  /** Rare animals and rare moments: the stretch, the curled-up sleeper, the dive. */
  get photo(): number {
    const moment = this.clip === 'leap' || this.mode === 'dive' ? 0.3 : this.clip === 'stretch' || this.clip === 'groom' || this.clip === 'squabble' ? 0.15 : this.clip === 'sleep' ? 0.1 : this.mode === 'escort' ? 0.12 : 0;
    return Math.min(1, this.#photo + moment);
  }

  /** Nothing in this game kills an animal. It gets hurt, screams and is gone; the people around do the rest. */
  damage(info: DamageInfo): void {
    if (this.alive) this.#harm(this, info);
  }

  play(clip: ClipId, fade = 0.35, rate?: number): void {
    const seconds = clipRows(this.def.family, clip).seconds;
    this.rate = rate ?? 1 / seconds;
    if (clip === this.clip) return;
    // A fade that is cut short continues from the stronger picture.
    if (this.fade < 0.5) {
      this.oldClip = this.clip;
      this.oldPhase = this.phase;
    }
    this.clip = clip;
    this.fade = 1;
    this.#fadeSpeed = 1 / Math.max(fade, 0.01);
    // Gaits continue in step; everything else starts at its beginning.
    if (this.def.stride[clip] === undefined || this.def.stride[this.oldClip] === undefined) this.phase = clipRows(this.def.family, clip).loop ? this.rng.next() : 0;
  }

  /** True when a clip that plays once has reached its end. */
  get finished(): boolean {
    return !clipRows(this.def.family, this.clip).loop && this.phase >= 1;
  }

  /** Moves the picture: clip, eyelids, head. */
  advance(dt: number): void {
    const stride = this.def.stride[this.clip];
    const step = stride ? (Math.hypot(this.velocity.x, this.velocity.z) / (stride * this.scale)) * dt : this.rate * dt;
    if (clipRows(this.def.family, this.clip).loop) this.phase = (this.phase + step) % 1;
    else this.phase = Math.min(1, this.phase + step);
    if (this.fade > 0) this.fade = Math.max(0, this.fade - this.#fadeSpeed * dt);

    this.#blink -= dt;
    if (this.#blink < -0.12) this.#blink = 2 + this.rng.next() * 5;
    const lid = this.shut || this.#blink < 0 ? 1 : 0;
    this.eyes += (lid - this.eyes) * Math.min(1, dt * (this.shut ? 3 : 24));

    let yaw = 0, pitch = 0;
    if (this.watching && !this.shut) {
      const dx = this.watching.x - this.position.x, dz = this.watching.z - this.position.z, dy = this.watching.y - this.position.y - this.def.height * this.scale;
      const turn = angleDelta(this.yaw, Math.atan2(-dx, -dz));
      if (Math.abs(turn) < 2) {
        yaw = clamp(turn, -1.15, 1.15);
        pitch = clamp(Math.atan2(dy, Math.hypot(dx, dz)), -0.6, 0.75);
      }
    }
    const k = 1 - Math.exp(-dt * 5);
    this.lookYaw += (yaw - this.lookYaw) * k;
    this.lookPitch += (pitch - this.lookPitch) * k;
  }

  enter(mode: Mode, seconds: number): void {
    this.mode = mode;
    this.timer = seconds;
  }

  leavePerch(): void {
    this.perch = null;
    this.release?.();
    this.release = null;
  }
}

function pickCoat(def: SpeciesDef, rng: SeededRng): number {
  let left = rng.next() * def.coats.reduce((s, c) => s + c.weight, 0);
  const i = def.coats.findIndex((c) => (left -= c.weight) < 0);
  return i < 0 ? 0 : i;
}
