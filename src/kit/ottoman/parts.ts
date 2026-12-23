import type { ModelBuilderApi } from '@contracts';

/** Position, turn about +Y and size of one copy of a part. */
export interface Place { x: number; y?: number; z: number; ry?: number; s?: number }

type Draw = (b: ModelBuilderApi) => void;

/**
 * Collects repeated parts (windows, columns, small domes) of a whole composition, so that every kind becomes
 * one instanced draw call instead of one per wall. Pass one `Parts` to several kit functions and call
 * `flush` once at the end, in the frame in which it was created.
 *
 * A drawing function handed to `add` must not use `b.instances` itself.
 */
export class Parts {
  readonly #kinds = new Map<string, { draw: Draw; places: Required<Place>[] }>();
  #frame: Required<Place> = { x: 0, y: 0, z: 0, ry: 0, s: 1 };

  /** One more copy of the part `key`; `key` must name every parameter that changes the shape. */
  add(key: string, place: Place, draw: Draw): void {
    const kind = this.#kinds.get(key);
    if (kind) kind.places.push(this.#place(place));
    else this.#kinds.set(key, { draw, places: [this.#place(place)] });
  }

  /** Runs `fn` in a child frame of both the builder and this collection. */
  at(b: ModelBuilderApi, place: Place, fn: () => void): void {
    const saved = this.#frame;
    this.#frame = this.#place(place);
    b.at(place, fn);
    this.#frame = saved;
  }

  /** Like `b.ring`, for functions that also add parts. */
  ring(b: ModelBuilderApi, count: number, radius: number, fn: (i: number) => void, opts: { start?: number; sweep?: number } = {}): void {
    for (const [i, p] of ringPlaces(count, radius, opts).entries()) this.at(b, p, () => fn(i));
  }

  /** Draws everything collected so far. Only the most frequent kinds cost a draw call; the rest joins the main mesh. */
  flush(b: ModelBuilderApi, drawCalls = b.lod === 0 ? 10 : 3): void {
    const kinds = [...this.#kinds.values()].sort((p, q) => q.places.length - p.places.length);
    kinds.forEach(({ draw, places }, i) => {
      if (i < drawCalls && places.length >= 12) b.instances(places, draw);
      else for (const p of places) b.at(p, draw);
    });
    this.#kinds.clear();
  }

  #place(p: Place): Required<Place> {
    const f = this.#frame;
    const c = Math.cos(f.ry), s = Math.sin(f.ry);
    return {
      x: f.x + (p.x * c + p.z * s) * f.s, y: f.y + (p.y ?? 0) * f.s, z: f.z + (p.z * c - p.x * s) * f.s,
      ry: f.ry + (p.ry ?? 0), s: f.s * (p.s ?? 1),
    };
  }
}

/** Uses the caller's collection, or a temporary one that is drawn right away. */
export function withParts(b: ModelBuilderApi, parts: Parts | undefined, fn: (parts: Parts) => void): void {
  if (parts) return fn(parts);
  const own = new Parts();
  fn(own);
  own.flush(b);
}

/** Places on a circle that look outwards; `start` 90 degrees is the front (-Z), angles run counter-clockwise from above. */
export function ringPlaces(count: number, radius: number, opts: { start?: number; sweep?: number } = {}): Place[] {
  const { start = Math.PI / 2, sweep = Math.PI * 2 } = opts;
  const full = Math.abs(sweep - Math.PI * 2) < 1e-6;
  return Array.from({ length: count }, (_, i) => {
    const a = start + (sweep * i) / (full ? count : Math.max(1, count - 1));
    return { x: radius * Math.cos(a), z: -radius * Math.sin(a), ry: a - Math.PI / 2 };
  });
}
