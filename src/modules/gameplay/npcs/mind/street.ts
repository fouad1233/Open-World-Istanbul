import type { EntityRef, LocalText, Point3, Rng, RoadGraphService, Vec3 } from '@contracts';
import type { SpotService } from '@contracts/ext/spots.ts';
import type { FootMap } from '../nav/foot-map.ts';
import type { Routes } from '../nav/routes.ts';
import type { Person } from '../body/person.ts';

/** A car, a tram, a bike near the crowd. */
export interface Mover {
  x: number; y: number; z: number; vx: number; vz: number; speed: number; yaw: number;
  /** Half length and half width. */
  long: number; wide: number;
  kind: string;
  /** The player sits at the wheel. */
  player: boolean;
}

/** The player as strangers see them. */
export interface Stranger {
  position: Readonly<Point3>;
  velocity: Readonly<Point3>;
  yaw: number;
  speed: number;
  onFoot: boolean;
  /** A gun or a blade in the hand; `aims` = it points somewhere. */
  armed: boolean;
  aims: boolean;
}

/** Everything a mind may know about the city. The real one is `life/city.ts`; tests bring their own. */
export interface Street {
  /** Seconds of game time. */
  readonly now: number;
  readonly hour: number;
  /** 0 = Sunday. */
  readonly weekday: number;
  readonly month: number;
  readonly rain: number;
  readonly snow: number;
  readonly night: number;
  readonly map: FootMap;
  readonly routes: Routes;
  readonly rng: Rng;
  readonly spots: SpotService | undefined;
  readonly roads: RoadGraphService | undefined;
  readonly player: Stranger | null;
  /** The player as something that can be hit and followed. */
  readonly suspect: EntityRef | null;
  /** When anybody last made a remark to the player. */
  remarked: number;
  readonly movers: readonly Mover[];
  /** Finds a way and gives it to the person. False = there is none, or the search budget of this frame is spent (`busy`). */
  send(p: Person, x: number, z: number, pace?: number): boolean;
  readonly busy: boolean;
  ground(x: number, z: number, from: number): number;
  near(x: number, z: number, radius: number, visit: (p: Person) => void): void;
  /** Lights and cars: may somebody step on the road here? */
  mayCross(p: Person, bx: number, bz: number): boolean;
  /** A line for this occasion that has not been heard for an hour. */
  line(p: Person, when: string): LocalText | null;
  sound(p: Person, id: string, volume?: number): void;
  /** The police get to know something. */
  report(p: Person, about: 'weapon' | 'assault' | 'reckless' | 'panic', at: Vec3): void;
  /** Something nice to photograph near here: direction of a landmark. */
  sight(x: number, z: number): { x: number; z: number } | null;
  /** Doors of shops around: people go in and come out. */
  door(x: number, z: number, radius: number, rng: Rng): { x: number; z: number; yaw: number } | null;
  /** Leaves the world: went into a shop, boarded a bus. */
  vanish(p: Person): void;
  /** Has lost the way: leaves the world as soon as nobody can see it. */
  giveUp(p: Person): void;
}
