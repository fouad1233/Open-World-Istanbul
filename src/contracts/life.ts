/** Things to do: interactions, items, shops, interiors, jobs, money, police, cheats, missions, saves. */
import type { GameContext } from './kernel.ts';
import type { ModelBuilderApi } from './builder.ts';
import type { EntityRef } from './entities.ts';
import type { LatLon, LocalText, Point3, Unsubscribe, Vec3 } from './common.ts';

/** Anything the player can use with the interact key. */
export interface Interactable {
  id: string;
  position: Point3;
  radius: number;
  /** `Sit down`, `Buy a simit (15 ₺)`, `Switch the oven on`. */
  prompt: LocalText | (() => LocalText);
  /** Highest wins when several are in reach. Default 0. */
  priority?: number;
  /** Must be in front of the player. */
  facing?: boolean;
  enabled?(): boolean;
  /** Seconds to hold the key; 0 = tap. */
  hold?: number;
  use(ctx: GameContext): void | Promise<void>;
}

export interface InteractionService {
  add(item: Interactable): Unsubscribe;
  readonly current: Interactable | null;
}

export type ItemEffect = { health?: number; hunger?: number; stamina?: number; armor?: number };

/** Food, drinks, tools and junk; registered by content packs. */
export interface ItemDef {
  id: string;
  name: LocalText;
  icon: string;
  kind: 'food' | 'drink' | 'ingredient' | 'tool' | 'weapon' | 'trash' | 'gift' | 'key';
  price: number;
  effect?: ItemEffect;
  /** Prop in the hand while it is used. */
  prop?: string;
  /** What is left over: simit paper goes to the bin. */
  leaves?: string;
  /** Oven or stove result. */
  cooksInto?: { item: string; seconds: number; on: 'oven' | 'stove' };
}

export interface InventoryService {
  registerItem(def: ItemDef): void;
  readonly items: ReadonlyMap<string, ItemDef>;
  count(id: string): number;
  add(id: string, n?: number): void;
  remove(id: string, n?: number): boolean;
  list(): ReadonlyArray<{ item: ItemDef; count: number }>;
  /** Eats, drinks or equips. */
  use(id: string): boolean;
}

export interface EconomyService {
  readonly money: number;
  earn(amount: number, reason: string): void;
  /** False and no change when the player cannot pay. */
  spend(amount: number, reason: string): boolean;
}

/** `src/content/shops/<id>/index.ts`: one kind of shop, used at every matching map location. */
export interface ShopType {
  id: string;
  name: LocalText;
  /** `shop.bakery`, `amenity.cafe`: POI types that become this shop. */
  poiTypes: readonly string[];
  /** Invented shop names for the signs. */
  names: readonly string[];
  sign: { background: string; color: string; font: 'sans' | 'serif' | 'display' | 'neon' };
  stock: ReadonlyArray<{ item: string; price: number }>;
  opens: number;
  closes: number;
  keeper: string;
  greeting: LocalText;
  /** Interior id when the player can walk in, otherwise served at the door. */
  interior?: string;
  /** Tables on the pavement where the player can sit down. */
  outdoorSeats?: boolean;
}

/** `src/content/interiors/<id>/index.ts`: a room set reached through a door. */
export interface InteriorDef {
  id: string;
  name: LocalText;
  /** Floor size; the model must stay inside. */
  size: { x: number; y: number; z: number };
  spawn: { position: Vec3; yaw: number };
  build(b: ModelBuilderApi, opts: { seed: number }): void;
  /** Local coordinates; the interiors module converts and registers them. */
  interactables(ctx: GameContext, room: InteriorRoom): readonly Interactable[];
  npcs?: ReadonlyArray<{ archetype: string; position: Vec3; yaw: number; activity: string }>;
  ambience?: string;
}

export interface InteriorRoom {
  toWorld(local: Vec3): Vec3;
  state: Record<string, unknown>;
  leave(): Promise<void>;
}

export interface InteriorService {
  enter(id: string, opts?: { seed?: number; exitTo?: Vec3; exitYaw?: number }): Promise<void>;
  leave(): Promise<void>;
  readonly current: string | null;
}

export interface WantedService {
  /** 0..5 stars. */
  readonly level: number;
  crime(kind: 'theft' | 'assault' | 'murder' | 'reckless' | 'weapon' | 'explosion' | 'police-attack', at: Point3, victim?: EntityRef): void;
  set(level: number): void;
  /** Police ignore the player while true. */
  immune: boolean;
}

export interface WeaponDef {
  id: string;
  name: LocalText;
  kind: 'melee' | 'pistol' | 'smg' | 'shotgun' | 'rifle' | 'launcher' | 'thrown';
  damage: number;
  range: number;
  /** Rounds per minute. */
  rate: number;
  magazine: number;
  spread: number;
  price: number;
  prop: string;
}

export interface CombatService {
  give(weapon: string, ammo?: number): void;
  readonly current: { def: WeaponDef; magazine: number; ammo: number } | null;
  readonly weapons: ReadonlyMap<string, WeaponDef>;
  explode(at: Point3, radius: number, damage: number, cause?: EntityRef): void;
}

/** `src/content/cheats/<pack>/index.ts` exports `CheatDef[]`. */
export interface CheatDef {
  /** Letters only, typed while playing. */
  code: string;
  aliases?: readonly string[];
  name: LocalText;
  category: 'player' | 'vehicle' | 'weapon' | 'world' | 'police' | 'people' | 'fun';
  /** Repeated use switches it off again. */
  toggle?: boolean;
  run(ctx: GameContext, active: boolean): void | Promise<void>;
}

export interface CheatService {
  register(cheat: CheatDef): Unsubscribe;
  readonly all: readonly CheatDef[];
  run(code: string): boolean;
  readonly usedCount: number;
}

/** Side jobs and, later, the story. A mission is a list of steps run one after another. */
export interface MissionDef {
  id: string;
  name: LocalText;
  kind: 'tutorial' | 'story' | 'job' | 'race' | 'challenge';
  /** Marker in the world; absent = started by code. */
  start?: { at: LatLon; prompt: LocalText };
  requires?: readonly string[];
  /** Parallel universes: missions of other universes stay hidden. */
  universe?: string;
  skippable?: boolean;
  reward?: { money?: number; items?: readonly string[] };
  run(m: MissionContext): Promise<void>;
}

/** Everything a mission script needs; each call resolves when the player has done it. */
export interface MissionContext {
  readonly game: GameContext;
  objective(text: LocalText): void;
  help(text: LocalText, seconds?: number): Promise<void>;
  say(speaker: string, text: LocalText, seconds?: number): Promise<void>;
  goTo(at: LatLon | Vec3, opts?: { radius?: number; inVehicle?: boolean; text?: LocalText }): Promise<void>;
  until(condition: () => boolean, opts?: { timeout?: number }): Promise<void>;
  wait(seconds: number): Promise<void>;
  choose(question: LocalText, options: readonly LocalText[]): Promise<number>;
  /** Cleaned up when the mission ends in any way. */
  own<T extends { dispose(): void } | Unsubscribe>(thing: T): T;
  fail(reason: LocalText): never;
  readonly aborted: boolean;
}

export interface MissionService {
  register(def: MissionDef): Unsubscribe;
  readonly all: ReadonlyMap<string, MissionDef>;
  readonly active: MissionDef | null;
  start(id: string): Promise<'done' | 'failed' | 'skipped'>;
  skip(): void;
  isDone(id: string): boolean;
  universe: string;
}

export interface SaveService {
  /** Each module saves its own section, so removing a module never breaks a save. */
  section(id: string, io: { save(): unknown; load(data: unknown): void }): Unsubscribe;
  save(slot?: string): Promise<void>;
  load(slot?: string): Promise<boolean>;
  slots(): Promise<ReadonlyArray<{ slot: string; date: number; label: string }>>;
}
