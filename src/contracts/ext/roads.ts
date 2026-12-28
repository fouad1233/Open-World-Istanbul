/** Additions of the `roads` module: exits by mode, lane widths, and the `signals` service with every traffic light of the city. */
import type { Vec3 } from '../common.ts';

export type CarLight = 'green' | 'yellow' | 'red';
/** `blink`: whoever is on the crossing finishes, nobody starts any more. */
export type WalkLight = 'walk' | 'blink' | 'wait';

/** One traffic light post at the right kerb of an approach. */
export interface SignalPost {
  id: number;
  /** Index into `SignalService.junctions`. */
  junction: number;
  /** The approach it speaks to. */
  edge: number;
  direction: 1 | -1;
  /** Foot of the post on the sidewalk, height of the road beside it. */
  position: Vec3;
  /** `rotation.y` of the model: its front (-Z) looks at the drivers who come. */
  yaw: number;
  /** Lanes that wait here; from three on an arm over the road is usual. */
  lanes: number;
  /** Somebody can cross here on foot: the post carries a pedestrian light as well. */
  walk: boolean;
}

export interface SignalJunction {
  id: number;
  position: Vec3;
  /** Seconds of one full round. */
  cycle: number;
  posts: readonly SignalPost[];
}

/** All lights follow `ctx.time.elapsed`, so every module sees the same colour at the same moment. */
export interface SignalService {
  readonly junctions: readonly SignalJunction[];
  readonly posts: readonly SignalPost[];
  postsNear(x: number, z: number, radius: number): readonly SignalPost[];
  car(post: SignalPost): CarLight;
  /** For people who cross the road of this approach. */
  walk(post: SignalPost): WalkLight;
  /** What a driver on this edge needs to know, or null without a light. `stop` = metres along the edge (`LanePosition.s`) of the stop line, `next` = seconds until the colour changes. */
  approach(edge: number, direction: 1 | -1): { light: CarLight; stop: number; next: number; post: SignalPost } | null;
  /** Light for somebody who wants to cross the road at this place (a zebra); `none` = no signal near, look and go. */
  crossing(x: number, z: number): WalkLight | 'none';
}

export interface RoadArrays {
  nodes: { count: number; xz: Float32Array; flags: Uint8Array };
  edges: {
    count: number; from: Uint32Array; to: Uint32Array; class: Uint8Array; lanesForward: Uint8Array; lanesBackward: Uint8Array;
    speed: Uint8Array; width: Float32Array; flags: Uint8Array; name: Uint32Array; osm: Uint32Array; start: Uint32Array;
  };
  points: { count: number; xz: Float32Array; y: Float32Array };
  names: readonly string[];
  /** Metres from the start of its edge, for every point. */
  along: Float32Array;
  length: Float32Array;
  /** Unit vectors times 127 in the direction from -> to: x, z at the start, x, z at the end. */
  ends: Int8Array;
  /** Edges at node n: `touch[touchStart[n]]` up to `touchStart[n + 1]`, as arcs that LEAVE the node (edge * 2, + 1 against the points). */
  touchStart: Uint32Array;
  touch: Uint32Array;
  /** Edges per square cell. */
  grid: { cell: number; x: number; z: number; columns: number; rows: number; start: Uint32Array; edges: Uint32Array };
  /** Size of the part of the network every node belongs to, for cars (there and back) and on foot. */
  reach: { car: Uint32Array; foot: Uint32Array; carPart: Uint32Array; footPart: Uint32Array };
}

/** Travel times to and from a few far corners of the city: a sharp lower bound for the route search. */
export interface LandmarkTable {
  count: number;
  /** Seconds per step. */
  unit: number;
  /** `count` steps per place; 65535 = unreachable. `from` = landmark to place, `to` = place to landmark. A place is a node on foot and the end of an arc by car. */
  from: Uint16Array;
  to: Uint16Array;
}

declare module '../world.ts' {
  interface RoadGraphService {
    /** The arrays behind all answers, for modules that go through the whole city. Shared: read them, never write or transfer them. */
    readonly data: RoadArrays;
    /** Only what this mode may use: cars never against a one-way street, people never on a motorway. Without a mode: everything that is legal by car, and paths. */
    exits(node: number, mode: 'car' | 'foot'): ReadonlyArray<{ edge: number; direction: 1 | -1 }>;
    /** Metres; the painted lanes have the same width. */
    laneWidth(edge: number): number;
    isRoundabout(edge: number): boolean;
    /** Open to this mode at all, in either direction. */
    allows(edge: number, mode: 'car' | 'foot'): boolean;
  }
}
declare module '../services.ts' {
  interface ServiceMap { signals: SignalService }
}
declare module '../jobs.ts' {
  interface JobMap {
    /** `roads.owc` -> graph with all lookup tables. */
    'roads/open': { in: ArrayBuffer; out: RoadArrays };
    'roads/landmarks': { in: Omit<RoadArrays, 'points' | 'names' | 'grid' | 'along'>; out: { car: LandmarkTable; foot: LandmarkTable } };
  }
}
