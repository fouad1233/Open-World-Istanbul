/**
 * Additions of the `interiors` module: what a room can say about itself beyond its shape.
 *
 * Working devices are placed by name: `b.anchor('fixture.cooker', [x, 0, z], yaw)` inside `InteriorDef.build` draws a cooker
 * and makes it work. The list of kinds is in the README of the module.
 */
import type { LatLon, Unsubscribe, Vec2, Vec3 } from '../common.ts';
import type { ModelInstance } from '../render.ts';
import type { GameContext } from '../kernel.ts';
import type { ModelData } from '../model.ts';
import type { CharacterLook } from '../characters.ts';
import type { BlipIcon } from '../ui.ts';

/** `none`: no windows, nothing is painted outside. */
export type InteriorScene = 'bosphorus' | 'strait' | 'golden-horn' | 'skyline' | 'street' | 'none';

export interface InteriorView {
  /** From Cihangir, from a waterside mansion in Kandilli, from Pera, from a tower in Levent, across a street in Balat. */
  scene: InteriorScene;
  /** Metres above the sea; sets how much water and how many roofs are visible. */
  height: number;
  /** Compass direction the -Z side of the room looks to. The real sun then comes through the right windows. */
  headingDeg: number;
}

export interface PlanOpening {
  /** Metres from `from` to the middle of the opening. */
  x: number;
  /** Sill height; 0 = one can walk through. */
  y?: number;
  w: number;
  h: number;
  /** `window` = casements with panes and sill, `pane` = one big sheet, `door` = casing with an open leaf, `arch`, `hole`. Default `window` above the floor, else `door`. */
  fit?: 'window' | 'pane' | 'door' | 'arch' | 'hole';
  /** Curtains at both sides, and net in front of the glass. */
  curtain?: string;
  net?: boolean;
  /** Colour of frames and casing. */
  frame?: string;
}

export interface PlanWall {
  /** Line of the face that looks into the room, on the left when walking from `from` to `to`: outer walls run counter-clockwise. x, z. */
  from: Vec2;
  to: Vec2;
  h: number;
  /** Metres; default 0.25 for outer walls. */
  t?: number;
  mat?: string;
  tint?: string;
  /** Panelling or tiles up to this height. */
  dado?: { h: number; mat: string; tint?: string };
  /** Colour of skirting board and cornice; null = none. */
  trim?: string | null;
  /** Skirting on the other face, too. */
  inner?: boolean;
  openings?: readonly PlanOpening[];
}

/** What one walks on in a room: the sound of the steps. */
export type RoomGround = 'wood' | 'tile' | 'carpet' | 'concrete' | 'cobble';

export interface PlanFloor {
  /** Corners x, z. */
  min: Vec2;
  max: Vec2;
  y?: number;
  mat: string;
  tint?: string;
  /** Clear height; absent = open above. */
  h?: number;
  ceiling?: { mat: string; tint?: string; rose?: boolean; beams?: number };
}

/** Floors, ceilings and walls with their colliders. */
export interface RoomPlan {
  floors: readonly PlanFloor[];
  walls: readonly PlanWall[];
}

/** Furniture from the stock of the module: `sofa`, `rug`, `bookshelf`... The list is in the README of the module. */
export interface Furnishing {
  kind: string;
  /** x, z on the floor or x, y, z. Things that stand at a wall have their back at z = 0, others are centred. Front to -Z. */
  at: Vec2 | Vec3;
  yaw?: number;
  w?: number;
  d?: number;
  h?: number;
  color?: string;
  color2?: string;
}

/** RGBA bytes, bottom row first. `color` = daylight, A = something is there; `info` = lit window, distance, lamp colour. */
export interface PaintedStrip {
  /** Ranges in degrees around the direction of the windows, or metres on a wall across the street. */
  frame: { width: number; height: number; left: number; right: number; bottom: number; top: number };
  color: Uint8Array;
  info: Uint8Array;
}

export interface InteriorPainting {
  /** So far away that it does not move when the player walks. */
  far: PaintedStrip;
  /** On a cylinder with this radius around the room, or on a plane this far in front of it: slides behind the window frame. */
  near: PaintedStrip | null;
  nearShape: { cylinder: number } | { plane: number } | null;
  /** What lies between: waves or a carpet of streets. */
  ground: 'water' | 'city';
}

declare module '../life.ts' {
  interface InteriorService {
    /** What is underfoot at a point of the world while a room is open; null outside. */
    underfoot?(x: number, y: number, z: number): RoomGround | null;
  }
  interface InteriorDef {
    /** For rooms without a `plan`, whose floor nobody could know otherwise. */
    ground?: RoomGround;
    view?: InteriorView;
    /** Drawn before `build`. */
    plan?: RoomPlan;
    furniture?: readonly Furnishing[];
    /** Colour of the cupboard under the sink, to match the counters. */
    cabinet?: string;
    /** Entrance used while no district has a place with this interior. */
    door?: { at: LatLon; headingDeg: number };
    /** On the map; default `home`, `garage` for rooms with bays. */
    blip?: BlipIcon;
    /** `buy` once and keep it, or pay per `night`. Absent = free. */
    price?: { buy?: number; night?: number };
    /** What lies in the fridge on the first visit: item id -> count. */
    stock?: Readonly<Record<string, number>>;
    /** Light thrown up by moving water: rectangle under the ceiling, local metres. */
    waterLight?: { x: number; y: number; z: number; w: number; d: number };
    /** Vehicles can be driven in; one entry per bay. The first one is where the car of the player arrives. */
    bays?: ReadonlyArray<{ position: Vec3; yaw: number }>;
    /** Behaviour while the player is inside. */
    live?(ctx: GameContext, room: InteriorRoom): { update?(dt: number): void; dispose?(): void } | void;
  }
  interface InteriorRoom {
    readonly id: string;
    readonly model: ModelInstance;
    /** Undone when the player leaves. */
    own(off: Unsubscribe): void;
    /** Remembers the look the player got in this room: new clothes, a haircut. */
    dressed?(look: CharacterLook): void;
  }
}

declare module '../events.ts' {
  interface GameEventMap {
    /** Shower or bath: dirt and blood are gone. */
    'home:washed': { interior: string };
    'home:slept': { interior: string; hours: number };
    /** A dish left the oven or the stove. `quality` 0 = ruined, 1 = perfect. */
    'home:cooked': { dish: string; quality: number };
    'home:ate': { dish: string; quality: number };
  }
}

declare module '../jobs.ts' {
  interface JobMap {
    /** Builds the geometry of one room. */
    'interiors/build': { in: { id: string; seed: number }; out: ModelData };
    /** Paints what the windows show. */
    'interiors/view': { in: { view: InteriorView; seed: number }; out: InteriorPainting | null };
  }
}
