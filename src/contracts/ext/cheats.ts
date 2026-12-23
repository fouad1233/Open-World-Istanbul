/**
 * Additions of the `cheats` module: what a cheat pack can use, and what other modules can ask.
 *
 * A cheat that cannot work right now throws a `CheatExcuse`; the player then reads why, nothing is counted or switched on.
 */
import type { LocalText, Unsubscribe } from '../common.ts';
import type { ServiceName } from '../services.ts';
import type { VehicleClass, VehicleKind } from '../vehicles.ts';

export interface CheatExcuse {
  excuse: LocalText;
}

/** Abilities outside the rules of the city. Cheats write them, the `cheats` module makes them work. */
export interface CheatPowers {
  /** Nothing hurts the player. */
  immortal: boolean;
  /** Never hungry. */
  fed: boolean;
  /** Endless stamina and breath. */
  tireless: boolean;
  /** Metres per second on top while sprinting, 0 = off. */
  runBoost: number;
  /** Metres per second at take-off, 0 = the normal jump. Up to 15 the landing is on both feet. */
  jumpSpeed: number;
  jetpack: boolean;
  /** Vehicle of the player: flies with the handbrake, drives on water, sticks to the road, cannot be seen, nitro on the boost key. */
  carsFly: boolean;
  carsFloat: boolean;
  carsGrip: boolean;
  carsHidden: boolean;
  carsNitro: boolean;
  /** What the vehicle of the player touches blows up. */
  carsExplosive: boolean;
  /** No car has weight. */
  carsWeightless: boolean;
  /** Colour of all cars nobody of us drives. */
  trafficPaint: string | null;
}

/** What to bring. The first id in the catalogue wins, then any vehicle with one of the classes, kinds or tags. */
export interface VehicleWish {
  ids?: readonly string[];
  classes?: readonly VehicleClass[];
  kinds?: readonly VehicleKind[];
  tags?: readonly string[];
}

export type FallingThing = 'tea' | 'simit' | 'money';

declare module '../life.ts' {
  interface CheatDef {
    /** Without these services the player reads that this part of the city is not there yet. */
    needs?: readonly ServiceName[];
    /** Of one group only one switch is on. */
    group?: string;
  }
  interface CheatService {
    /** Codes of the switches that are on. Modules may ask: `cheats.active.has('YESILDALGA')` = every traffic light is green. */
    readonly active: ReadonlySet<string>;
    readonly powers: CheatPowers;
    /** Everything that is switched on goes off. */
    stopAll(): void;
    /** Runs every so many seconds of game time, 0 = every frame. */
    every(seconds: number, run: () => void): Unsubscribe;
    /** A free place in front of the player, the nearest deep water for boats, the sky for aeroplanes. */
    bring(wish: VehicleWish): Promise<void>;
    /** Things that fall from the sky; null = nothing. */
    rain(thing: FallingThing | null): void;
    /** Glitter ball and turning lights over the player. */
    disco(on: boolean): void;
  }
}

declare module '../characters.ts' {
  interface CharacterHandle {
    /** Size of the head, 1 = natural. Optional: a cheat asks for it. */
    headSize?: number;
  }
}

declare module '../kernel.ts' {
  interface GameSettings {
    /** The list of all codes in the pause menu. Absent = only after the first code; with touch or a gamepad always. */
    cheatConsole?: boolean;
  }
}
