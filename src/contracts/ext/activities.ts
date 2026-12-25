/**
 * Small things to do: fishing, backgammon, a kite. One folder per activity in `src/content/activities`, default export an
 * `ActivityDef`; the `activities` module finds it, puts it into the city, offers it and runs `play`.
 *
 * `play` is a plain script. Every wait of the session throws when the player leaves, so a script needs no way out of its own,
 * and everything taken through the session (body, camera, models, people, sounds) goes back by itself.
 */
import type { SoundHandle, SoundOptions } from '../audio.ts';
import type { AnimationId, Npc } from '../characters.ts';
import type { LatLon, LocalText, Unsubscribe, Vec3 } from '../common.ts';
import type { ModelBuilderApi } from '../builder.ts';
import type { GameContext, Rng } from '../kernel.ts';
import type { DialogOptions } from './dialog.ts';

export interface ActivityPlace {
  at: LatLon;
  /** Direction the player looks to. Default 0. */
  headingDeg?: number;
  /** Shown on the map instead of the title. */
  name?: LocalText;
  /** The place is over water on purpose, or exactly here; default: moved to the nearest free ground. */
  exact?: boolean;
}

export interface ActivityDef {
  id: string;
  title: LocalText;
  /** `Tavla oyna (3 el)` */
  prompt: LocalText;
  /** The whole lesson in one line. `{interact}` becomes a key cap. */
  hint: LocalText;
  places?: readonly ActivityPlace[];
  /** Offered at free spots of this kind (`fishing`). */
  spot?: string;
  /** Offered wherever `where` agrees while this item is in the hand. */
  tool?: { item: string; where?(ctx: GameContext): boolean };
  /** Hours of the day, may cross midnight. */
  hours?: readonly [from: number, to: number];
  /** What stands there: a table, a cart, a target. Local metres, the player stands at the origin and looks to -Z. */
  setup?(b: ModelBuilderApi): void;
  /** Who waits there. */
  host?: { archetype: string; at: Vec3; yaw: number; activity?: string; animation?: AnimationId };
  /** `board` = a picture with a pointer, `stage` = played in the world, `free` = the player keeps the body. */
  mode: 'board' | 'stage' | 'free';
  play(session: ActivitySession): Promise<void>;
  /** Runs from the start of the game, for draws and deadlines. `memory` is the saved one. */
  live?(ctx: GameContext, memory: Record<string, unknown>): Unsubscribe | void;
}

/** One frame of the picture. Lengths in CSS pixels. */
export interface ActivityFrame {
  g: CanvasRenderingContext2D;
  w: number;
  h: number;
  /** Seconds since the activity began, and since the last frame. */
  t: number;
  dt: number;
  /** Space between the title and the buttons. */
  free: { x: number; y: number; w: number; h: number };
  text(text: LocalText | string, x: number, y: number, opts?: { size?: number; color?: string; align?: 'left' | 'center' | 'right'; weight?: number; max?: number }): void;
  /** Rounded plate in the colours of the interface. */
  plate(x: number, y: number, w: number, h: number, color?: string, radius?: number): void;
  /** Horizontal gauge 0..1; `good` marks the range to hit. */
  gauge(x: number, y: number, w: number, h: number, value: number, opts?: { color?: string; good?: readonly [number, number]; needle?: boolean }): void;
}

export type ActivityKey = 'main' | 'left' | 'right' | 'up' | 'down';

/** Keyboard, mouse, gamepad and touch in one. */
export interface ActivityKeys {
  /** -1..1, right and up positive. On touch screens a drag anywhere. */
  readonly x: number;
  readonly y: number;
  /** Radians the view turned in this frame; mouse, right stick, drag. */
  readonly look: Readonly<{ x: number; y: number }>;
  hit(key: ActivityKey): boolean;
  down(key: ActivityKey): boolean;
  /** Where the mouse or the finger is on the picture; `hit` = pressed in this frame. Null while the mouse is captured. */
  readonly pointer: Readonly<{ x: number; y: number; down: boolean; hit: boolean; released: boolean }> | null;
}

export interface ActivityModel {
  /** Local metres of the place. */
  move(x: number, y: number, z: number, yaw?: number): void;
  turn(rx: number, ry: number, rz: number): void;
  scale(k: number): void;
  show(visible: boolean): void;
  remove(): void;
}

export interface ActivityNote {
  /** Seconds from the start of the song. */
  at: number;
  /** Hertz; for drums 0 = low, 1 = high. */
  pitch: number;
  length: number;
  voice: 'saz' | 'zurna' | 'drum' | 'bass';
  volume?: number;
  /** Lane 0..3 (left, down, up, right) when the player has to play it. */
  lane?: number;
}

export interface ActivitySession {
  readonly game: GameContext;
  readonly def: ActivityDef;
  readonly rng: Rng;
  /** Saved between visits. Plain JSON. */
  readonly memory: Record<string, unknown>;
  readonly keys: ActivityKeys;
  /** Where the activity takes place, world metres. */
  readonly place: Readonly<{ x: number; y: number; z: number; yaw: number }>;
  readonly host: Npc | null;
  readonly over: boolean;

  /** Next frame; answers with its length in seconds. */
  frame(): Promise<number>;
  wait(seconds: number): Promise<void>;
  /** Called once per frame until the next call or null. */
  draw(paint: ((f: ActivityFrame) => void) | null): void;
  /** Line under the title. */
  line(text: LocalText | null): void;
  /** Labels of the button at the bottom, also the help for the keys. */
  button(text: LocalText | null): void;
  ask(dialog: DialogOptions): Promise<number>;
  /** Result with "again" and "enough". True = again. */
  again(text: LocalText, good?: boolean): Promise<boolean>;
  toast(text: LocalText, icon?: string): void;
  /** Words of the host, or of `speaker`. */
  say(text: LocalText, seconds?: number, speaker?: LocalText): void;

  /** Puts the body of the player somewhere, local metres. Seated poses have their seat 0.45 m over `at`: a stool of 0.38 m needs y = -0.07. */
  pose(animation: AnimationId, opts?: { at?: Vec3; yaw?: number; hold?: string | null }): void;
  /** Camera from here to there in local metres; `null` gives it back. */
  look(view: { from: Vec3; to: Vec3; fov?: number; cut?: boolean } | null): void;
  /** Local to world metres. */
  world(at: Vec3): Vec3;
  /** Local metres to CSS pixels; null = behind the camera. */
  project(at: Vec3): { x: number; y: number } | null;
  model(key: string, draw: (b: ModelBuilderApi) => void, at?: Vec3, yaw?: number): ActivityModel;
  person(archetype: string, at: Vec3, yaw: number, animation?: AnimationId): Npc | null;

  sound(id: string, opts?: SoundOptions): SoundHandle | null;
  /** Plays a score. `time` is its clock, also when there is no sound. */
  song(notes: readonly ActivityNote[]): { readonly time: number; stop(): void };
  /** Falling notes over four lanes; ends with the song. */
  rhythm(notes: readonly ActivityNote[], opts?: { onHit?(lane: number, quality: number): void }): Promise<{ hits: number; total: number; best: number; score: number }>;

  pay(amount: number, reason: string): boolean;
  earn(amount: number, reason: string): void;
  /** Keeps the better value in `memory.best`; true = new record. */
  record(value: number, better?: 'high' | 'low'): boolean;
  own(off: Unsubscribe): void;
}

export interface ActivityService {
  readonly all: ReadonlyMap<string, ActivityDef>;
  readonly active: string | null;
  /** At the nearest place, or right here. Resolves when it is over. */
  start(id: string): Promise<void>;
  stop(): void;
}

declare module '../services.ts' {
  interface ServiceMap { activities: ActivityService }
}

declare module '../events.ts' {
  interface GameEventMap {
    'activity:started': { id: string };
    /** `left` = the player walked away. */
    'activity:ended': { id: string; left: boolean };
    /** Something a cook, a mission or a statistic may want to know: `fish-caught`, `contest-won`. */
    'activity:feat': { id: string; feat: string; value: number };
  }
}
