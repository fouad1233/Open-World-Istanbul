import type { EntityKind, EntityRef, EntityService, Point3 } from '@contracts';
import { SpatialHash } from '@core';

/** About the usual question ("who is around me?"), so a query looks at few cells. */
const CELL = 32;
/** Metres a thing can move between two refreshes: a jet at 240 m/s needs 4 m per step. */
const SLACK = 4;
/** `near` answers in turn from several arrays, so the last few answers stay valid; keep one longer by copying it. */
const BUFFERS = 8;

export class EntityRegistry implements EntityService {
  readonly #byId = new Map<number, EntityRef>();
  readonly #hash = new SpatialHash<EntityRef>(CELL);
  readonly #buffers: EntityRef[][] = Array.from({ length: BUFFERS }, () => []);
  #buffer = 0;
  /** Candidates of `nearest`, one list per level: its filter may call `nearest` again. */
  readonly #scratch: EntityRef[][] = [];
  #depth = 0;
  #nextId = 1;

  // State of the running query; the visitor reads it, so no closure is created per call.
  #out: EntityRef[] = [];
  #kinds: readonly EntityKind[] | undefined;
  #x = 0;
  #y = 0;
  #z = 0;
  #r2 = 0;

  get count(): number {
    return this.#byId.size;
  }

  add<T extends EntityRef>(entity: T): T {
    if (this.#byId.get(entity.id) === entity) return entity;
    entity.id = this.#nextId++;
    this.#byId.set(entity.id, entity);
    this.#hash.move(entity, entity.position.x, entity.position.z);
    return entity;
  }

  remove(entity: EntityRef): void {
    if (this.#byId.get(entity.id) !== entity) return;
    this.#byId.delete(entity.id);
    this.#hash.delete(entity);
  }

  get(id: number): EntityRef | undefined {
    return this.#byId.get(id);
  }

  all(): IterableIterator<EntityRef> {
    return this.#byId.values();
  }

  /** Distances are measured in 3D between centres: somebody on the bridge is not near a boat below it. */
  near(position: Point3, radius: number, kinds?: readonly EntityKind[]): readonly EntityRef[] {
    return this.#search(this.#buffers[(this.#buffer = (this.#buffer + 1) % BUFFERS)]!, position, radius, kinds);
  }

  nearest(position: Point3, radius: number, filter?: (e: EntityRef) => boolean): EntityRef | null {
    const { x, y, z } = position, list = this.#search((this.#scratch[this.#depth] ??= []), position, radius);
    let best: EntityRef | null = null, least = Infinity;
    this.#depth++;
    try {
      for (let i = 0; i < list.length; i++) {
        const e = list[i]!, p = e.position, d = (p.x - x) ** 2 + (p.y - y) ** 2 + (p.z - z) ** 2;
        if (d >= least || (filter && !filter(e))) continue;
        best = e;
        least = d;
      }
    } finally {
      this.#depth--;
      list.length = 0;
    }
    return best;
  }

  #search(out: EntityRef[], position: Point3, radius: number, kinds?: readonly EntityKind[]): EntityRef[] {
    out.length = 0;
    this.#out = out;
    this.#kinds = kinds;
    this.#x = position.x;
    this.#y = position.y;
    this.#z = position.z;
    this.#r2 = radius * radius;
    const reach = radius + SLACK;
    // Many empty cells cost more than all entities.
    if (((2 * reach) / CELL + 1) ** 2 > this.#byId.size) for (const e of this.#byId.values()) this.#visit(e);
    else this.#hash.forEachNear(position.x, position.z, reach, this.#visit);
    return out;
  }

  /** Sorts everything into the grid again; call after things have moved. */
  refresh(): void {
    for (const e of this.#byId.values()) this.#hash.move(e, e.position.x, e.position.z);
  }

  clear(): void {
    this.#byId.clear();
    this.#hash.clear();
    for (const b of this.#buffers) b.length = 0;
    this.#out = [];
  }

  readonly #visit = (e: EntityRef): void => {
    if (this.#kinds && !this.#kinds.includes(e.kind)) return;
    const p = e.position, x = p.x - this.#x, y = p.y - this.#y, z = p.z - this.#z;
    if (x * x + y * y + z * z <= this.#r2) this.#out.push(e);
  };
}
