import type { Point3 } from '@contracts';
import type { Creature } from './creature.ts';

/** Something that moves and matters to animals. */
export interface Mover {
  kind: 'person' | 'car' | 'bike' | 'boat' | 'dog';
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  speed: number;
  /** Half its length. */
  size: number;
}

/** A vessel that gulls follow. */
export interface Vessel { position: Readonly<Point3>; velocity: Readonly<Point3>; yaw: number; length: number }

export interface Morsel { x: number; y: number; z: number; item: string; /** Bites left. */ left: number; until: number; /** Still in the air when it was announced. */ flying: boolean }

/**
 * What an animal can perceive. The brains know only this, so they run in tests on an empty plain.
 * Everything is refreshed by `Senses`.
 */
export interface Surroundings {
  /** Seconds of game time. */
  now: number;
  /** 0 = day, 1 = night. */
  night: number;
  rain: number;
  wind: Readonly<Point3>;
  player: { position: Readonly<Point3>; velocity: Readonly<Point3>; speed: number; onFoot: boolean } | null;
  movers: readonly Mover[];
  vessels: readonly Vessel[];
  food: readonly Morsel[];
  /** Height of the ground, or of a surface below `from`. */
  ground(x: number, z: number, from?: number): number;
  water(x: number, z: number): boolean;
  /** 0 = wall or water, 0.05 = road, 1 = pavement. */
  walkable(x: number, z: number): number;
  /** Straight way without walls and water. */
  clear(ax: number, az: number, bx: number, bz: number): boolean;
  /** Top of whatever stands there: roof edge, lamp post, bonnet. Null when there is nothing but ground. */
  top(x: number, z: number, from: number): number | null;
  voice(c: Creature, sound: string, volume?: number): void;
  /** A place to sit above the ground near a point, or null. */
  perch(c: Creature, radius: number): { x: number; y: number; z: number; yaw: number; release: (() => void) | null } | null;
  /** Roof or lamp post for a bird. */
  roost(c: Creature, radius: number): Point3 | null;
}
