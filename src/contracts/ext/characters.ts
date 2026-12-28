/** Additions of the `characters` module: jobs, and what a handle can do beyond the common contract. */
import type { CharacterLook } from '../characters.ts';
import type { Point3 } from '../common.ts';
import type { ModelData } from '../model.ts';

/** A body or a thing in a hand, cut into pieces of 64 triangles for the crowd shader. */
export interface PackedShape {
  /** 4 numbers per vertex: place and normal, texture coordinates, tone. */
  vertices: Uint32Array;
  /** 2 numbers per vertex: four bones, four weights. */
  skin: Uint32Array;
  /** 192 vertex numbers per piece; the last piece is filled up with empty triangles. */
  corners: Uint32Array;
  triangles: number;
}

export interface PackedBody extends PackedShape {
  joints: Float32Array;
  inverseBind: Float32Array;
  height: number;
}

export interface HeroBody {
  position: Float32Array;
  normal: Int8Array;
  uv: Float32Array;
  color: Uint8Array;
  joint: Uint8Array;
  weight: Uint8Array;
  index: Uint16Array;
  height: number;
  pictures: [top: string | null, bottom: string | null];
}

/** A clip, or two of them at once (`walk+phone`), as rows of bone matrices in half floats. */
export interface PackedClip {
  rows: Uint16Array;
  frames: number;
  seconds: number;
  loop: boolean;
  speed: number;
  /** Double steps in the clip: phases of different gaits fit together. */
  cycles: number;
  seat: number;
  next: string | null;
}

/** One frame of somebody close by, for a layer on the pose. Model space = the figure with its feet at the origin, looking to -Z. */
export interface PoseFrame {
  dt: number;
  /** World metres per metre of the model, and metres the figure is moved up. */
  scale: number;
  lift: number;
  /** Height of the ground over the origin under a point of the model, in its metres; null = far away or no world. */
  ground: ((x: number, z: number) => number) | null;
}

declare module '../jobs.ts' {
  interface JobMap {
    'characters/body': { in: { look: CharacterLook; lod: 0 | 1 | 2; url: string }; out: PackedBody };
    /** `clip` = a `Clip` of `@kit/person/motion` for people close by. */
    'characters/clip': { in: { id: string; joints: Float32Array; inverseBind: Float32Array; near: boolean }; out: { packed: PackedClip | null; clip: unknown } };
    /** The player in the fine level: attributes as in `PersonShape`, and the names of the pictures of top and bottom. */
    'characters/hero': { in: { look: CharacterLook; people: string; fine: string }; out: HeroBody };
    /** Addresses of top, bottom and small things; the texels of both layers. */
    'characters/hero-picture': { in: { urls: (string | null)[]; size: number }; out: Uint8Array };
    /** Head and hands of the player as texels: see `readHeroSkin` in `@kit/person`. */
    'characters/hero-skin': { in: { url: string; scale: number }; out: Uint8Array };
    /** A picture of faces or cloth as texels. */
    'characters/layer': { in: { url: string }; out: Uint8Array };
    /** `near` = the full model, `far` = the same thing for the right and the left hand of a crowd. */
    'characters/prop': { in: { id: string }; out: { near: ModelData; far: [right: PackedShape, left: PackedShape]; size: number } };
  }
}

declare module '../characters.ts' {
  interface CharacterHandle {
    /** Where a speech bubble stands: a hand above the hair, also of people who sit or lie. */
    speechPoint?(out: Point3): Point3;
    /**
     * A clip by its own id, for what needs a certain thing: `sit-ride.motorcycle`, `sit-ride.bicycle`, `lean.rail`, `cook.doner`.
     * List: `src/kit/person/motion/clips/README.md`. `speed` = playback rate.
     */
    playClip?(clip: string, opts?: { speed?: number; fade?: number; once?: boolean }): void;
    /**
     * The last word on the pose, every frame before it is drawn: a hand on an animal, a handshake. `pose` and `rig` are those of
     * `@kit/person/motion`. Called only for people close to the camera; null = no layer.
     */
    adjust?(layer: ((pose: Float32Array, rig: unknown, frame: PoseFrame) => void) | null): void;
    /**
     * Hangs the figure on something that moves, a seat for example. `place` writes `position` and `yaw`; it is called once for every picture, after
     * everything has moved and right before the figure is worked out. Whoever writes them in `lateUpdate` instead is one picture late: half a
     * metre at 30 m/s. null = the figure stands for itself again.
     */
    ride?(place: (() => void) | null): void;
  }
}
