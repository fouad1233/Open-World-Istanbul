/**
 * Additions of the `missions` module: what a mission script can ask for besides the basic calls of `MissionContext`.
 *
 * A script is run from the top again after "try again". Steps that were finished before the last failure are left out, so
 * everything a later step needs (vehicles, people) is asked for outside of steps, and values that must survive go into `memory`.
 * All texts may contain `{interact}` and other `ActionId`s, plus `{move}`, `{look}`, `{steer}`, `{gas}`, `{brakes}`, which name the
 * keys, the stick or the thumb of the current device.
 */
import type { ActionId, AxisId } from '../player.ts';
import type { GameEventMap } from '../events.ts';
import type { InteractionService } from '../life.ts';
import type { LatLon, LocalText, Unsubscribe, Vec3 } from '../common.ts';
import type { Npc } from '../characters.ts';
import type { PlayerMode } from '../player.ts';
import type { Vehicle } from '../vehicles.ts';

/** Two numbers = latitude, longitude on the surface there; three = world metres. */
export type MissionPlace = LatLon | Vec3;

export type Medal = 'gold' | 'silver' | 'bronze';

export interface MissionTimer {
  readonly left: number;
  readonly used: number;
  add(seconds: number): void;
  stop(): void;
}

export interface RideWatch {
  /** 1 = like on a cloud, 0 = the passengers are sick. */
  readonly comfort: number;
  readonly crashes: number;
  /** Metres and seconds since the start. */
  readonly metres: number;
  readonly seconds: number;
}

export interface RaceCourse {
  /** Key of times and ghosts. */
  id: string;
  kind: 'road' | 'water' | 'air';
  /** Places on the way; roads are found between them, on water and in the air the line is straight. Third number = metres above the sea. */
  via: ReadonlyArray<readonly [lat: number, lon: number, height?: number]>;
  laps?: number;
  vehicle: string;
  color?: string;
  /** Vehicle ids of the opponents. */
  rivals: readonly string[];
  /** Share of what the vehicle could do that opponents really do, about 0.8; the medals are measured with it as well. */
  pace: number;
  /** Paths and streets where only people walk count as well: islands, forest. */
  paths?: boolean;
}

export interface RaceResult {
  seconds: number;
  /** 1 = first; also 1 in a time trial. */
  place: number;
  medal: Medal | null;
  /** Faster than ever before. */
  record: boolean;
}

declare module '../life.ts' {
  interface MissionDef {
    /** One line for the list in the pause menu. */
    about?: LocalText;
    /** Without these services the mission stays hidden. */
    needs?: readonly (keyof import('../services.ts').ServiceMap)[];
    /** Where a race runs or what a job does; read by tests and by the list in the menu. */
    course?: RaceCourse;
    /** Can be done again and again; jobs, races and challenges always can. */
    repeatable?: boolean;
  }

  interface MissionService {
    /** Best times and other records of a mission or course. */
    record(id: string): { best: number; medal: Medal | null } | null;
    /** What the player is asked to do right now, for tests and helpers. */
    readonly waiting: readonly MissionWait[];
  }

  interface MissionContext {
    /** Left out when it was finished before the last failure. */
    step(id: string, body: () => Promise<void>): Promise<void>;
    /** Survives "try again". */
    readonly memory: Record<string, number | string | boolean>;

    /** Never despawned by others; gone after the mission unless the player sits in it. `ride` = the vehicle of the player: after a failure they sit in it where the step began. */
    vehicle(id: string, at: MissionPlace, opts?: { headingDeg?: number; color?: string; livery?: string; ride?: boolean; tags?: readonly string[] }): Promise<Vehicle>;
    /** Null when nobody lives in this city (module missing). */
    person(archetype: string, at: MissionPlace, opts?: { headingDeg?: number; activity?: string }): Promise<Npc | null>;
    /** Walks to a free seat and gets in; after a few seconds they simply sit there. */
    getIn(who: Npc | null, vehicle: Vehicle): Promise<void>;
    getOut(who: Npc | null, vehicle: Vehicle): void;

    /** Marker in the world plus prompt at this place. */
    use(at: MissionPlace, prompt: LocalText, opts?: { radius?: number; hold?: number; text?: LocalText; modes?: readonly PlayerMode[]; column?: boolean }): Promise<void>;
    board(vehicle: Vehicle, text?: LocalText): Promise<void>;
    alight(text?: LocalText): Promise<void>;
    /** The vehicle of the player stands still within the circle. */
    stopAt(at: MissionPlace, opts?: { radius?: number; text?: LocalText }): Promise<void>;
    /** Until one of the keys was held or tapped for `seconds` in all (default: once). */
    press(keys: ReadonlyArray<ActionId | AxisId>, opts?: { text?: LocalText; seconds?: number }): Promise<void>;
    /** Taps against a bar that sinks. False = lost. */
    wrestle(strength: number, opts?: { text?: LocalText }): Promise<boolean>;
    /** Press when the moment comes. False = missed. */
    react(key: ActionId, opts: { text: LocalText; within: number }): Promise<boolean>;
    event<K extends keyof GameEventMap>(name: K, filter?: (payload: GameEventMap[K]) => boolean, opts?: { text?: LocalText; timeout?: number }): Promise<GameEventMap[K] | null>;
    teleport(at: MissionPlace, opts?: { headingDeg?: number; title?: LocalText }): Promise<void>;
    /** Waits for something outside the script, without outliving it. */
    during<T>(work: Promise<T>): Promise<T>;

    /** Shown at the top; `late` fails the mission at zero. */
    timer(seconds: number, opts: { label: LocalText; late?: LocalText }): MissionTimer;
    /** Line of the job panel. */
    line(label: LocalText, value: () => string): Unsubscribe;
    /** Fails the mission as soon as it is true. */
    guard(broken: () => boolean, reason: LocalText): Unsubscribe;
    every(seconds: number, run: (dt: number) => void): Unsubscribe;
    pay(amount: number, reason: string): void;

    /** Right-hand lane next to this place, looking along the road, as near as possible to `headingDeg`. */
    road(at: MissionPlace, headingDeg?: number): { position: Vec3; yaw: number };
    /** Metres by road, or straight when there is none. */
    way(from: MissionPlace, to: MissionPlace): number;
    point(at: MissionPlace): Vec3;
    ride(vehicle: Vehicle): RideWatch;

    race(course: RaceCourse): Promise<RaceResult>;
    /** Wooden ramp; `at` is the foot, the slope rises along `headingDeg`. */
    ramp(at: MissionPlace, headingDeg: number, size?: { length?: number; height?: number; width?: number }): void;
    /** The next leap of the vehicle that is longer than `metres`; shorter ones are announced. */
    leap(metres: number, opts?: { text?: LocalText }): Promise<{ metres: number; seconds: number }>;
    /** The player touches the ground after a fall or a glide: metres from the middle of the target. */
    landing(at: MissionPlace, opts: { radius: number; text?: LocalText }): Promise<number>;
    /** Remembers the better one. True when it is the best so far. */
    record(value: number, opts?: { lower?: boolean; medal?: Medal }): boolean;
  }
}

export interface MissionWait {
  kind: 'time' | 'until' | 'goto' | 'stop' | 'use' | 'board' | 'alight' | 'press' | 'wrestle' | 'react' | 'event' | 'race' | 'leap' | 'landing' | 'choice';
  /** Where to go for it, live. */
  at?(): Vec3 | null;
  radius?: number;
  vehicle?: Vehicle;
  keys?: ReadonlyArray<ActionId | AxisId>;
  event?: string;
  use?: Parameters<InteractionService['add']>[0];
}

declare module '../jobs.ts' {
  interface JobMap {
    'missions/ramp': { in: { length: number; height: number; width: number }; out: import('../model.ts').ModelData };
  }
}
