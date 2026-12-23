import type { ModelBuilderApi, Vec3 } from '@contracts';
import { compose, identity, multiply, type Mat } from '../model/matrix.ts';

type Draw = (b: ModelBuilderApi) => void;
type Frame = Exclude<Parameters<ModelBuilderApi['at']>[0], number>;

interface Group {
  places: Array<{ x: number; y: number; z: number; ry: number; s: number }>;
  draw: Draw;
}

/** Below this number of copies plain triangles are cheaper than one more draw call. */
const WORTH_INSTANCING = 8;

/**
 * Collects equal parts (windows, balconies, brackets) of one or many houses and draws each kind with one instanced call.
 *
 * `b.instances` wants all places at once, but houses meet their windows one by one in nested frames. The builder does not
 * reveal its transform, so a site listens to the frame calls of this one builder object while it is open.
 */
export class Site {
  readonly b: ModelBuilderApi;
  readonly #groups = new Map<string, Group>();
  #frame: Mat = identity();
  /** Inside nodes and instanced templates parts cannot be collected; they are drawn on the spot. */
  #direct = false;

  constructor(b: ModelBuilderApi) {
    this.b = b;
    this.#listen();
  }

  /** Registers one copy of a part in the current frame, moved by `at`. Everything that changes its look belongs into `key`. */
  part(name: string, key: unknown, at: { x?: number; y?: number; z?: number; ry?: number }, draw: Draw): void {
    const m = multiply(this.#frame, compose([at.x ?? 0, at.y ?? 0, at.z ?? 0], [0, at.ry ?? 0, 0], [1, 1, 1]));
    const s = m[4]!;
    // Instances know only a turn about the vertical axis and one scale.
    const upright = Math.abs(m[1]!) + Math.abs(m[3]!) + Math.abs(m[5]!) + Math.abs(m[7]!) < 1e-6 && s > 0
      && Math.abs(Math.hypot(m[0]!, m[2]!) - s) < 1e-6 && Math.abs(m[0]! - m[8]!) < 1e-6;
    if (this.#direct || !upright) return void this.b.at(at, draw);
    const id = `${name}|${JSON.stringify(key)}`;
    let group = this.#groups.get(id);
    if (!group) this.#groups.set(id, (group = { places: [], draw }));
    group.places.push({ x: m[9]!, y: m[10]!, z: m[11]!, ry: Math.atan2(m[6]!, m[0]!), s });
  }

  /** Draws everything collected and gives the builder back as it was. */
  close(): void {
    const groups = [...this.#groups.values()];
    this.#groups.clear();
    this.#direct = true;
    for (const { places, draw } of groups) {
      if (this.b.lod === 0 && places.length >= WORTH_INSTANCING) this.b.instances(places, draw);
      else for (const p of places) this.b.at(p, draw);
    }
  }

  #listen(): void {
    const { b } = this;
    const [at, node, instances] = [b.at, b.node, b.instances];
    const inside = (m: Mat, run: () => void): void => {
      const saved = this.#frame;
      this.#frame = multiply(saved, m);
      run();
      this.#frame = saved;
    };
    const directly = (run: () => void): void => {
      const saved = this.#direct;
      this.#direct = true;
      run();
      this.#direct = saved;
    };
    const own = b as { -readonly [K in keyof ModelBuilderApi]: ModelBuilderApi[K] };
    own.at = ((...args: [Frame, Draw] | [number, number, number, Draw]) => {
      const t: Frame = args.length === 4 ? { x: args[0], y: args[1], z: args[2] } : args[0];
      const fn = args[args.length - 1] as Draw;
      const s = t.s ?? 1;
      inside(compose([t.x ?? 0, t.y ?? 0, t.z ?? 0], [t.rx ?? 0, t.ry ?? 0, t.rz ?? 0], typeof s === 'number' ? [s, s, s] : s), () => at.call(b, t, fn));
      return b;
    }) as ModelBuilderApi['at'];
    own.repeat = (count: number, step: Vec3, fn) => {
      for (let i = 0; i < count; i++) b.at(step[0] * i, step[1] * i, step[2] * i, () => fn(b, i));
      return b;
    };
    own.ring = (count, radius, fn, opts = {}) => {
      const start = opts.start ?? Math.PI / 2, sweep = opts.sweep ?? Math.PI * 2;
      const full = Math.abs(sweep - Math.PI * 2) < 1e-6;
      for (let i = 0; i < count; i++) {
        const a = start + (sweep * i) / (full ? count : Math.max(1, count - 1));
        b.at({ x: radius * Math.cos(a), z: -radius * Math.sin(a), ry: a - Math.PI / 2 }, () => fn(b, i, a));
      }
      return b;
    };
    own.mirrorX = (fn) => {
      fn(b, 1);
      return b.at({ s: [-1, 1, 1] }, () => fn(b, -1));
    };
    own.node = (name, pivot, fn) => {
      directly(() => node.call(b, name, pivot, fn));
      return b;
    };
    own.instances = (places, fn) => {
      directly(() => instances.call(b, places, fn));
      return b;
    };
  }
}

const LISTENED = ['at', 'repeat', 'ring', 'mirrorX', 'node', 'instances'] as const;
const running = new WeakMap<ModelBuilderApi, Site>();

/** Gives `fn` the site that is open on this builder, or opens one and draws its parts at the end. */
export function onSite(b: ModelBuilderApi, fn: (s: Site) => void): void {
  const open = running.get(b);
  if (open) return fn(open);
  const site = new Site(b);
  running.set(b, site);
  try {
    fn(site);
    site.close();
  } finally {
    running.delete(b);
    // The methods of the class show through again.
    for (const name of LISTENED) delete (b as Partial<ModelBuilderApi>)[name];
  }
}

/** Several houses that share their windows, balconies and brackets: far fewer draw calls than one by one. */
export function street(b: ModelBuilderApi, fn: () => void): void {
  onSite(b, fn);
}
