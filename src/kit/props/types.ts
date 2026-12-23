import type { AnimationId, ModelBuilderApi, Vec3 } from '@contracts';
import type { SpotKind } from '@contracts/ext/spots.ts';

/** One thing that stands on a street, on a table or in a room. */
export interface PropDef {
  /** One line for the Atlas: what it is and how big. */
  about: string;
  /** Drawn on the ground, centred, front to -Z. Same seed, same look. */
  build(b: ModelBuilderApi, opts: { seed: number }): void;
  /** Where somebody can sit or stand to use it, in the prop's own frame. `kind` as in `contracts/ext/spots.ts`, default `seat`. */
  spots?: ReadonlyArray<{ position: Vec3; yaw: number; pose: AnimationId; kind?: SpotKind }>;
  /** Metres per second at which a vehicle knocks it over; absent = it stops the car. */
  breaksAt?: number;
  /** Kilograms once it has been knocked over or picked up. */
  mass?: number;
  tags?: readonly string[];
}

export type PropSet = Readonly<Record<string, PropDef>>;
