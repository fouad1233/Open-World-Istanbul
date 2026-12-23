/** Cats, dogs, gulls, pigeons. Provided by the `animals` module. */
import type { EntityRef } from '../entities.ts';
import type { Vec3 } from '../common.ts';

export type AnimalKind = 'cat' | 'dog' | 'gull' | 'pigeon' | 'crow' | 'dolphin' | 'horse';

export interface Animal extends EntityRef {
  readonly kind: 'animal';
  readonly species: AnimalKind;
}

export interface AnimalService {
  spawn(species: AnimalKind, position: Vec3, opts?: { seed?: number; persistent?: boolean }): Animal;
  despawn(animal: Animal): void;
  /** Crumbs, fish, simit: animals nearby come. */
  feed(at: Vec3, item: string): void;
  /** Birds take off, cats run. */
  scare(at: Vec3, radius: number): void;
  readonly all: ReadonlySet<Animal>;
}

declare module '../services.ts' {
  interface ServiceMap { animals: AnimalService }
}
