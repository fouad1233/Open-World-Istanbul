/** Everything that lives in the world and can be found, hit or followed. */
import type { Point3, Vec3 } from './common.ts';

export type EntityKind = 'player' | 'npc' | 'animal' | 'vehicle' | 'train' | 'prop';

export type DamageType = 'melee' | 'bullet' | 'explosion' | 'collision' | 'fall' | 'drown' | 'fire';

export interface DamageInfo {
  amount: number;
  type: DamageType;
  source?: EntityRef;
  point?: Vec3;
  /** World-space push in newton-seconds. */
  impulse?: Vec3;
}

export interface EntityRef {
  /** Unique for the session; assigned by `EntityService.add`. */
  id: number;
  readonly kind: EntityKind;
  /** Live world position. Read only. */
  readonly position: Readonly<Point3>;
  readonly velocity: Readonly<Point3>;
  /** `rotation.y` in three.js terms: 0 looks north (-Z), positive turns left. */
  readonly yaw: number;
  /** Horizontal bounding radius. */
  readonly radius: number;
  readonly alive: boolean;
  /** Free-form labels: `polis`, `taksi`, `kedi`, `mission-target`. */
  readonly tags: ReadonlySet<string>;
  damage?(info: DamageInfo): void;
}

export interface EntityService {
  add<T extends EntityRef>(entity: T): T;
  remove(entity: EntityRef): void;
  get(id: number): EntityRef | undefined;
  /** Backed by a spatial hash; the returned array is reused, copy it to keep it. */
  near(position: Point3, radius: number, kinds?: readonly EntityKind[]): readonly EntityRef[];
  nearest(position: Point3, radius: number, filter?: (e: EntityRef) => boolean): EntityRef | null;
  readonly count: number;
}
