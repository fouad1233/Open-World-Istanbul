/** Cats, dogs, gulls, pigeons. Provided by the `animals` module. */
import type { EntityRef } from '../entities.ts';
import type { Vec3 } from '../common.ts';

export type AnimalKind = 'cat' | 'dog' | 'gull' | 'pigeon' | 'crow' | 'dolphin' | 'horse';

export interface Animal extends EntityRef {
  readonly kind: 'animal';
  readonly species: AnimalKind;
  /** Coat, for descriptions: `tabby`, `ginger`, `sandy`. */
  readonly coat?: string;
  /** What a picture of it is worth, 0..1: 0.05 = pigeon, 0.35 = white cat with odd eyes, 1 = dolphin in the air. Changes with what it does. */
  readonly photo?: number;
}

export interface AnimalService {
  spawn(species: AnimalKind, position: Vec3, opts?: { seed?: number; persistent?: boolean; /** Lies in a room, on a sofa or a counter, and stays there; `position` is the place it lies on. */ house?: boolean }): Animal;
  despawn(animal: Animal): void;
  /** Crumbs, fish, simit: animals nearby come. */
  feed(at: Vec3, item: string): void;
  /** Birds take off, cats run. */
  scare(at: Vec3, radius: number): void;
  readonly all: ReadonlySet<Animal>;
}

/** One coat picture and one skeleton family, baked in a worker; see `src/kit/animal`. */
export interface AnimalBakeJobs {
  /** `unknown` = `FamilyBake` of the kit: contracts do not import from the kit. */
  'animals/bake': { in: { family: 'beast' | 'bird' }; out: unknown };
  /** Pictures of these coat layers one after another, RGBA. */
  'animals/coats': { in: { layers: number[] }; out: Uint8Array };
}

declare module '../jobs.ts' {
  interface JobMap extends AnimalBakeJobs {}
}

declare module '../events.ts' {
  interface GameEventMap {
    /** The player stroked or fed an animal. */
    'animal:petted': { animal: Animal };
    'animal:fed': { animal: Animal; item: string };
    /** Somebody hurt an animal. People nearby take it very badly. */
    'animal:harmed': { animal: Animal; by: EntityRef | null; position: Vec3 };
  }
}

declare module '../services.ts' {
  interface ServiceMap { animals: AnimalService }
}
