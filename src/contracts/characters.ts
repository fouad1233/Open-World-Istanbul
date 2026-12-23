/** People and animals: looks, animation and the instanced crowd renderer behind one handle. */
import type { EntityRef } from './entities.ts';
import type { Point3, Vec3, Weighted } from './common.ts';

export type AnimationId =
  | 'idle' | 'walk' | 'run' | 'sprint' | 'crouch' | 'jump' | 'fall' | 'land' | 'swim' | 'tread' | 'climb'
  | 'sit' | 'sit-ground' | 'sit-drive' | 'sit-ride' | 'sit-eat' | 'sit-tea' | 'stand-eat' | 'drink' | 'talk' | 'listen' | 'wave'
  | 'phone' | 'selfie' | 'clap' | 'dance' | 'halay' | 'fish' | 'sell' | 'sweep' | 'cook' | 'carry' | 'push-cart' | 'lean'
  | 'play-saz' | 'pray' | 'pet' | 'punch' | 'kick' | 'swing' | 'aim' | 'shoot' | 'reload' | 'throw' | 'pickup'
  | 'hit' | 'knockdown' | 'get-up' | 'die' | 'hands-up' | 'flee' | 'enter-car' | 'exit-car';

export type HairStyle = 'none' | 'short' | 'buzz' | 'curly' | 'long' | 'ponytail' | 'bun' | 'bald-ring' | 'headscarf';
export type TopStyle = 'tshirt' | 'shirt' | 'sweater' | 'jacket' | 'coat' | 'suit' | 'vest' | 'apron' | 'uniform' | 'jersey' | 'dress' | 'hoodie' | 'robe';
export type BottomStyle = 'jeans' | 'trousers' | 'shorts' | 'skirt' | 'long-skirt' | 'shalwar';
export type HatStyle = 'none' | 'cap' | 'beanie' | 'flat-cap' | 'fez' | 'helmet' | 'police-cap' | 'captain' | 'chef' | 'sun-hat' | 'hard-hat';

export interface CharacterLook {
  sex: 'male' | 'female';
  age: 'child' | 'young' | 'adult' | 'elder';
  /** Metres. */
  height: number;
  /** 0 = slim, 1 = heavy. */
  build: number;
  skin: string;
  hair: { style: HairStyle; color: string };
  beard?: 'none' | 'stubble' | 'moustache' | 'full';
  top: { style: TopStyle; color: string; accent?: string };
  bottom: { style: BottomStyle; color: string };
  shoes: { color: string };
  hat?: { style: HatStyle; color: string };
  glasses?: boolean;
  backpack?: string;
}

/** `src/content/characters/<id>/index.ts`: a kind of person, not one person. */
export interface CharacterArchetype {
  id: string;
  /** Turkish label shown in debug tools: `simitçi`, `turist`, `balıkçı`. */
  label: string;
  /** Returns a new look for every seed. */
  look(rng: { next(): number; pick<T>(l: readonly T[]): T; range(a: number, b: number): number; chance(p: number): boolean }): CharacterLook;
  /** What they do when nothing else happens; see `NpcActivity`. */
  activities: Weighted;
  walkSpeed: number;
  /** 0 = flees at once, 1 = fights back. */
  courage: number;
  /** Lines over their head, Turkish and English. */
  lines: ReadonlyArray<{ tr: string; en: string; when: 'greet' | 'bump' | 'scared' | 'angry' | 'sell' | 'idle' }>;
  carries?: string;
  tags?: readonly string[];
}

export interface CharacterHandle {
  readonly look: CharacterLook;
  position: Point3;
  yaw: number;
  visible: boolean;
  play(anim: AnimationId, opts?: { speed?: number; fade?: number; once?: boolean; upperBody?: boolean }): void;
  readonly animation: AnimationId;
  /** Aim or look direction in world space; null = straight ahead. */
  lookAt(target: Point3 | null): void;
  /** Hand prop from the prop library: `simit`, `tea`, `fishing-rod`, `phone`, `pistol`. */
  hold(prop: string | null, hand?: 'left' | 'right'): void;
  /** World position of a bone, for the camera and for muzzle flashes. */
  bone(name: 'head' | 'chest' | 'hand.l' | 'hand.r' | 'hips' | 'foot.l' | 'foot.r', out: Point3): Point3;
  setLook(look: CharacterLook): void;
  dispose(): void;
}

export interface CharacterService {
  /** `hero` = full detail for the player and for close-ups, `crowd` = instanced. */
  create(look: CharacterLook, opts?: { detail?: 'hero' | 'crowd' }): CharacterHandle;
  randomLook(archetype: string, seed: number): CharacterLook;
  readonly archetypes: ReadonlyMap<string, CharacterArchetype>;
}

/** Pedestrian AI. */
export interface NpcSpawn {
  archetype: string;
  position: Vec3;
  yaw?: number;
  /** Fixed activity from a district spot; free roaming when absent. */
  activity?: string;
  persistent?: boolean;
  tags?: readonly string[];
  look?: CharacterLook;
}

export interface Npc extends EntityRef {
  readonly kind: 'npc';
  readonly archetype: string;
  readonly handle: CharacterHandle;
  health: number;
  say(text: { tr: string; en: string }, seconds?: number): void;
  /** Overrides the brain until `release`. Used by missions and by interactions. */
  command(cmd: NpcCommand): void;
  release(): void;
}

export type NpcCommand =
  | { type: 'goto'; to: Vec3; speed?: 'walk' | 'run' }
  | { type: 'follow'; target: EntityRef; distance?: number }
  | { type: 'animate'; animation: AnimationId; seconds?: number }
  | { type: 'enter'; vehicle: EntityRef; seat?: string }
  | { type: 'attack'; target: EntityRef }
  | { type: 'flee'; from: Vec3 };

export interface NpcService {
  spawn(spawn: NpcSpawn): Npc;
  despawn(npc: Npc): void;
  readonly all: ReadonlySet<Npc>;
  /** Frightens everyone around: shots, crashes, explosions. */
  panic(center: Point3, radius: number, cause?: EntityRef): void;
}
