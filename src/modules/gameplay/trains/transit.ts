import type { TransitPassage, Traveller } from '@contracts/ext/boarding.ts';
import type { EntityRef, Vehicle } from '@contracts';
import type { TransitArrival, TransitProvider, TransitService, TransitStop } from '@contracts/ext/transit.ts';

/** The one address for everything that runs by timetable; `trains` and `ferries` answer behind it. */
export class Transit implements TransitService {
  readonly #providers: TransitProvider[] = [];
  #stops: TransitStop[] = [];

  register(provider: TransitProvider): void {
    this.#providers.push(provider);
    this.#stops = this.#providers.flatMap((p) => p.stops);
  }
  get stops(): readonly TransitStop[] {
    return this.#stops;
  }
  arrivals(stop: string, count = 4): readonly TransitArrival[] {
    return this.#providers.find((p) => p.stops.some((s) => s.id === stop))?.arrivals(stop, count) ?? [];
  }
  passage(who: Traveller): TransitPassage | null {
    let best: TransitPassage | null = null;
    for (const p of this.#providers) {
      const way = p.passage?.(who);
      if (way && (!best || way.distance < best.distance)) best = way;
    }
    return best;
  }
  carrying(who: EntityRef): Vehicle | null {
    for (const p of this.#providers) {
      const v = p.carrying(who);
      if (v) return v;
    }
    return null;
  }
}
