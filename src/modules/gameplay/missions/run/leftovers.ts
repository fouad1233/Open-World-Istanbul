import type { GameContext, Npc, Vehicle } from '@contracts';

/** Metres at which nobody notices that something is gone. */
const FAR = { vehicle: 140, person: 60 };

/** Cars and people of a mission that is over. They must not vanish before the eyes of the player, so they go when he is gone. */
export class Leftovers {
  readonly #ctx: GameContext;
  readonly #vehicles = new Set<Vehicle>();
  readonly #people = new Set<Npc>();

  constructor(ctx: GameContext) {
    this.#ctx = ctx;
  }

  get count(): number {
    return this.#vehicles.size + this.#people.size;
  }

  vehicle(v: Vehicle): void {
    (v.tags as Set<string>).delete('mission');
    this.#vehicles.add(v);
    this.tick();
  }

  person(n: Npc): void {
    n.release();
    this.#people.add(n);
    this.tick();
  }

  /** Once a second is enough. */
  tick(): void {
    const { services } = this.#ctx, player = services.tryGet('player'), at = player?.position;
    const far = (p: { x: number; z: number }, metres: number): boolean => !at || Math.hypot(p.x - at.x, p.z - at.z) > metres;
    for (const v of this.#vehicles) {
      if (player?.vehicle === v || (v.alive && !far(v.position, FAR.vehicle))) continue;
      this.#vehicles.delete(v);
      services.tryGet('vehicles')?.despawn(v);
    }
    for (const n of this.#people) {
      if (n.alive && !far(n.position, FAR.person)) continue;
      this.#people.delete(n);
      services.tryGet('npcs')?.despawn(n);
    }
  }
}
