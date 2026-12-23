import type { ModelBuilderApi } from '@contracts';

/** Position and heading of a part or a whole house. */
export interface Place {
  x?: number;
  y?: number;
  z?: number;
  ry?: number;
}

interface Group {
  places: Array<{ x: number; y: number; z: number; ry: number }>;
  draw: (b: ModelBuilderApi) => void;
}

/** Below this number of copies plain triangles are cheaper than one more draw call. */
const WORTH_INSTANCING = 8;

/**
 * Collects equal parts (windows, balconies, brackets) of one or many houses and draws each kind with one instanced call.
 * It follows the frame itself because the builder does not reveal its transform: move things with `within`, not with `b.at`.
 */
export class Site {
  readonly b: ModelBuilderApi;
  readonly #groups = new Map<string, Group>();
  #at = { x: 0, y: 0, z: 0, ry: 0 };

  constructor(b: ModelBuilderApi) {
    this.b = b;
  }

  /** Runs `fn` in a child frame; parts registered inside follow it. */
  within(at: Place, fn: () => void): void {
    const saved = this.#at;
    this.#at = this.#moved(at);
    this.b.at(at, fn);
    this.#at = saved;
  }

  /** Registers one copy of a part. Everything that changes its look belongs into `key`. */
  part(name: string, key: unknown, at: Place, draw: (b: ModelBuilderApi) => void): void {
    const id = `${name}|${JSON.stringify(key)}`;
    let group = this.#groups.get(id);
    if (!group) this.#groups.set(id, (group = { places: [], draw }));
    group.places.push(this.#moved(at));
  }

  flush(): void {
    for (const { places, draw } of this.#groups.values()) {
      if (this.b.lod === 0 && places.length >= WORTH_INSTANCING) this.b.instances(places, draw);
      else for (const p of places) this.b.at(p, draw);
    }
    this.#groups.clear();
  }

  #moved(at: Place): { x: number; y: number; z: number; ry: number } {
    const { x, y, z, ry } = this.#at;
    const [c, s] = [Math.cos(ry), Math.sin(ry)];
    const [px, pz] = [at.x ?? 0, at.z ?? 0];
    return { x: x + px * c + pz * s, y: y + (at.y ?? 0), z: z - px * s + pz * c, ry: ry + (at.ry ?? 0) };
  }
}

const running = new WeakMap<ModelBuilderApi, Site>();

/** Gives `fn` the site that is open on this builder, or opens one and draws its parts at the end. */
export function onSite(b: ModelBuilderApi, fn: (s: Site) => void): void {
  const open = running.get(b);
  if (open) return fn(open);
  const site = new Site(b);
  running.set(b, site);
  try {
    fn(site);
    site.flush();
  } finally {
    running.delete(b);
  }
}

/** Several houses that share their windows, balconies and brackets: far fewer draw calls. Move houses only with the given `place`. */
export function street(b: ModelBuilderApi, fn: (place: (at: Place, house: () => void) => void) => void): void {
  onSite(b, (s) => fn((at, house) => s.within(at, house)));
}
