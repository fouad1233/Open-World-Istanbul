import type {
  BalustradeOptions, BoxOptions, CardOptions, ColliderShape, CutPlane, DoorOptions, ExtrudeOptions, Greeble, LatticeOptions, Lod, LoftOptions,
  LoftSection, ModelBuilderApi, ModelData, ModelLight, ModelSign, OpeningSpec, PrimitiveOptions, RoundOptions, Vec2, Vec3, WarpSpec, WindowOptions,
} from '@contracts';
import * as architecture from './architecture.ts';
import { callSite, describeCall, ModelError } from './errors.ts';
import * as flat from './flat.ts';
import { loft } from './loft.ts';
import * as greebles from './greebles.ts';
import { compose } from './matrix.ts';
import { doorUnit, windowUnit } from './openings.ts';
import * as panels from './panels.ts';
import { HALF_PI, Pen, TAU } from './pen.ts';
import * as railings from './railings.ts';
import { relief, type TextOptions } from './relief.ts';
import * as solids from './solids.ts';
import * as structure from './structure.ts';
import { clip, warp } from './sub-model.ts';
import * as sweeps from './sweeps.ts';
import * as walls from './walls.ts';

type Frame = Exclude<Parameters<ModelBuilderApi['at']>[0], number>;

export interface ModelBuilderOptions {
  lod?: Lod;
  seed?: string | number;
  /** Triangles this model may have at this level; without it, those of a landmark. */
  budget?: number;
}

/** What a landmark may cost at each level (AGENTS.md, section 7). */
const BUDGET = [120_000, 15_000, 1_500] as const;
/** Enough to learn from; a mistake in a loop would repeat itself thousands of times. */
const MAX_WARNINGS = 60;

/** The modelling language: a thin, chainable face over the shape functions of this folder. See README.md. */
export class ModelBuilder implements ModelBuilderApi {
  readonly lod: Lod;
  readonly detail: boolean;
  /** Likely mistakes, each with the call that made it. */
  readonly warnings: string[] = [];
  readonly #pen: Pen;
  readonly #budget: number;
  /** Triangles drawn by each call itself, without the calls inside of it. */
  readonly #spent = new Map<string, number>();
  #inner = 0;
  #largest = { triangles: 2000, call: '' };

  constructor(opts: ModelBuilderOptions = {}) {
    this.lod = opts.lod ?? 0;
    this.#budget = opts.budget ?? BUDGET[this.lod];
    this.detail = this.lod === 0;
    this.#pen = new Pen(this.lod, opts.seed ?? 'model');
  }

  /** Wraps every public call once, so that a mistake is reported with the name, the arguments and the line of the call. */
  static {
    const { prototype } = ModelBuilder;
    for (const name of Object.getOwnPropertyNames(prototype)) {
      const plain: unknown = Object.getOwnPropertyDescriptor(prototype, name)!.value;
      if (name === 'constructor' || typeof plain !== 'function') continue;
      const call = function (this: ModelBuilder, ...args: unknown[]): unknown {
        const pen = this.#pen, { doubts } = pen, before = pen.triangles + pen.copied, outside = this.#inner;
        this.#inner = 0;
        try {
          const result: unknown = plain.apply(this, args);
          const all = pen.triangles + pen.copied - before, own = all - this.#inner;
          this.#inner = outside + all;
          if (own) this.#spent.set(name, (this.#spent.get(name) ?? 0) + own);
          if (own > this.#largest.triangles) this.#largest = { triangles: own, call: `${describeCall(name, args)}${callSite()}` };
          if (doubts.length) {
            const where = `${describeCall(name, args)}${callSite()}`;
            for (const text of doubts.splice(0)) if (this.warnings.length < MAX_WARNINGS) this.warnings.push(`${where}: ${text}`);
          }
          return result;
        } catch (e) {
          if (e instanceof ModelError) e.locate(name, args);
          throw e;
        }
      };
      Object.defineProperty(prototype, name, { value: call, writable: true, configurable: true });
    }
  }

  /* ------------------------------------------------------------ state */

  random(min = 0, max = 1): number {
    return this.#pen.rng.range(min, max);
  }

  mat(id: string, tint?: string): this {
    this.#pen.setMaterial(id, tint);
    return this;
  }

  tint(color: string): this {
    this.#pen.setTint(color);
    return this;
  }

  uvScale(k: number): this {
    this.#pen.setUvScale(k);
    return this;
  }

  ao(k: number): this {
    this.#pen.setAo(k);
    return this;
  }

  /* ------------------------------------------------------------ frames */

  at(...args: [number, number, number, (b: this) => void] | [Frame, (b: this) => void]): this {
    if (args.length === 4) {
      const [x, y, z, fn] = args;
      this.#pen.inside(compose([x, y, z], [0, 0, 0], [1, 1, 1]), () => fn(this));
    } else {
      const [t, fn] = args;
      const s = t.s ?? 1;
      this.#pen.inside(compose([t.x ?? 0, t.y ?? 0, t.z ?? 0], [t.rx ?? 0, t.ry ?? 0, t.rz ?? 0], typeof s === 'number' ? [s, s, s] : s), () => fn(this));
    }
    return this;
  }

  repeat(count: number, step: Vec3, fn: (b: this, i: number) => void): this {
    for (let i = 0; i < count; i++) this.#pen.inside(compose([step[0] * i, step[1] * i, step[2] * i], [0, 0, 0], [1, 1, 1]), () => fn(this, i));
    return this;
  }

  ring(count: number, radius: number, fn: (b: this, i: number, angle: number) => void, opts: { start?: number; sweep?: number } = {}): this {
    const start = opts.start ?? HALF_PI, sweep = opts.sweep ?? TAU;
    const full = Math.abs(sweep - TAU) < 1e-6;
    for (let i = 0; i < count; i++) {
      const a = start + (sweep * i) / (full ? count : Math.max(1, count - 1));
      this.#pen.inside(compose([radius * Math.cos(a), 0, -radius * Math.sin(a)], [0, a - HALF_PI, 0], [1, 1, 1]), () => fn(this, i, a));
    }
    return this;
  }

  mirrorX(fn: (b: this, side: 1 | -1) => void): this {
    fn(this, 1);
    this.#pen.inside(compose([0, 0, 0], [0, 0, 0], [-1, 1, 1]), () => fn(this, -1));
    return this;
  }

  node(name: string, pivot: Vec3, fn: (b: this) => void): this {
    structure.node(this.#pen, name, pivot, () => fn(this));
    return this;
  }

  instances(placements: ReadonlyArray<structure.Placement>, fn: (b: this) => void): this {
    structure.instances(this.#pen, placements, () => fn(this));
    return this;
  }

  /* ------------------------------------------------------------ shapes */

  box(w: number, h: number, d: number, opts?: BoxOptions): this {
    solids.box(this.#pen, w, h, d, opts);
    return this;
  }

  cylinder(radius: number, h: number, opts?: RoundOptions & { top?: number }): this {
    solids.cylinder(this.#pen, radius, h, opts);
    return this;
  }

  cone(radius: number, h: number, opts?: RoundOptions): this {
    solids.cone(this.#pen, radius, h, opts);
    return this;
  }

  sphere(radius: number, opts?: RoundOptions & { squash?: number }): this {
    solids.sphere(this.#pen, radius, opts);
    return this;
  }

  dome(radius: number, opts?: RoundOptions & { rise?: number; ribs?: number }): this {
    solids.dome(this.#pen, radius, opts);
    return this;
  }

  torus(radius: number, tube: number, opts?: RoundOptions): this {
    solids.torus(this.#pen, radius, tube, opts);
    return this;
  }

  lathe(profile: readonly Vec2[], opts?: RoundOptions): this {
    solids.lathe(this.#pen, profile, opts);
    return this;
  }

  extrude(outline: readonly Vec2[], h: number, opts?: ExtrudeOptions): this {
    sweeps.extrude(this.#pen, outline, h, opts);
    return this;
  }

  sweep(profile: readonly Vec2[], path: readonly Vec3[], opts?: { closed?: boolean; capEnds?: boolean; smooth?: boolean }): this {
    sweeps.sweep(this.#pen, profile, path, opts);
    return this;
  }

  tube(path: readonly Vec3[], radius: number, opts?: sweeps.TubeOptions): this {
    sweeps.tube(this.#pen, path, radius, opts);
    return this;
  }

  loft(sections: readonly LoftSection[], opts?: LoftOptions): this {
    loft(this.#pen, sections, opts);
    return this;
  }

  cable(a: Vec3, b: Vec3, sag: number, radius: number, segments?: number): this {
    sweeps.cable(this.#pen, a, b, sag, radius, segments);
    return this;
  }

  tri(a: Vec3, b: Vec3, c: Vec3): this {
    flat.tri(this.#pen, a, b, c);
    return this;
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3): this {
    flat.quad(this.#pen, a, b, c, d);
    return this;
  }

  polygon(points: readonly Vec3[]): this {
    flat.polygon(this.#pen, points);
    return this;
  }

  mesh(positions: ArrayLike<number>, indices: ArrayLike<number>, opts?: { normals?: ArrayLike<number>; uvs?: ArrayLike<number>; smooth?: boolean }): this {
    flat.mesh(this.#pen, positions, indices, opts);
    return this;
  }

  roof(kind: 'hip' | 'gable' | 'pyramid' | 'shed', w: number, d: number, h: number, opts?: PrimitiveOptions & { overhang?: number; thickness?: number }): this {
    architecture.roof(this.#pen, kind, w, d, h, opts);
    return this;
  }

  wall(length: number, h: number, thickness: number, openings?: readonly OpeningSpec[], opts?: Parameters<ModelBuilderApi['wall']>[4]): this {
    walls.wall(this.#pen, length, h, thickness, openings, opts);
    return this;
  }

  arch(w: number, h: number, depth: number, opts?: PrimitiveOptions & { shape?: 'round' | 'pointed' | 'ogee' | 'segmental'; pier?: number; top?: number }): this {
    walls.arch(this.#pen, w, h, depth, opts);
    return this;
  }

  stairs(w: number, rise: number, run: number, steps: number, opts?: PrimitiveOptions & { solid?: boolean }): this {
    architecture.stairs(this.#pen, w, rise, run, steps, opts);
    return this;
  }

  card(w: number, h: number, opts?: CardOptions): this {
    panels.card(this.#pen, w, h, opts);
    return this;
  }

  lattice(w: number, h: number, opts?: PrimitiveOptions & LatticeOptions): this {
    panels.lattice(this.#pen, w, h, opts);
    return this;
  }

  along(path: readonly Vec3[], step: number, fn: (b: this, i: number) => void, opts?: { closed?: boolean; ends?: boolean }): this {
    railings.along(this.#pen, path, step, (i) => fn(this, i), opts);
    return this;
  }

  balustrade(path: readonly Vec3[], opts?: BalustradeOptions): this {
    this.#pen.withState(() => railings.balustrade(this.#pen, path, opts));
    return this;
  }

  rope(path: readonly Vec3[], radius: number, opts?: { sag?: number; strands?: number; pitch?: number; closed?: boolean }): this {
    railings.rope(this.#pen, path, radius, opts);
    return this;
  }

  chain(path: readonly Vec3[], wire: number, opts?: { sag?: number; link?: number }): this {
    railings.chain(this.#pen, path, wire, opts);
    return this;
  }

  text(text: string, size: number, opts?: TextOptions): this {
    relief(this.#pen, text, size, opts);
    return this;
  }

  window(w: number, h: number, opts?: PrimitiveOptions & WindowOptions): this {
    windowUnit(this.#pen, w, h, opts);
    return this;
  }

  door(w: number, h: number, opts?: PrimitiveOptions & DoorOptions): this {
    doorUnit(this.#pen, w, h, opts);
    return this;
  }

  greeble(kind: Greeble, opts?: PrimitiveOptions): this {
    greebles.greeble(this.#pen, kind, opts);
    return this;
  }

  clutter(w: number, d: number, opts?: { kinds?: readonly Greeble[]; count?: number }): this {
    greebles.clutter(this.#pen, w, d, opts);
    return this;
  }

  /* ------------------------------------------------------------ changes to a part */

  warp(how: WarpSpec | ((x: number, y: number, z: number) => Vec3), fn: (b: this) => void, opts?: { step?: number }): this {
    warp(this.#pen, how, () => fn(this), opts?.step);
    return this;
  }

  clip(planes: CutPlane | readonly CutPlane[], fn: (b: this) => void, opts?: { cap?: boolean | string }): this {
    clip(this.#pen, Array.isArray(planes) ? (planes as readonly CutPlane[]) : [planes as CutPlane], () => fn(this), opts?.cap);
    return this;
  }

  /* ------------------------------------------------------------ meaning */

  sign(text: string, w: number, h: number, opts?: PrimitiveOptions & Partial<Omit<ModelSign, 'text' | 'corners'>>): this {
    structure.sign(this.#pen, text, w, h, opts);
    return this;
  }

  light(at: Vec3, opts: Partial<Omit<ModelLight, 'position'>>): this {
    structure.light(this.#pen, at, opts);
    return this;
  }

  anchor(name: string, at: Vec3, yaw?: number): this {
    structure.anchor(this.#pen, name, at, yaw);
    return this;
  }

  collide(shape: ColliderShape): this {
    structure.collide(this.#pen, shape);
    return this;
  }

  collideBox(w: number, h: number, d: number, opts: PrimitiveOptions = {}): this {
    this.#pen.placed(opts, () => structure.collide(this.#pen, { shape: 'box', center: [0, h / 2, 0], halfExtents: [w / 2, h / 2, d / 2] }));
    return this;
  }

  collideCylinder(radius: number, h: number, opts: PrimitiveOptions = {}): this {
    this.#pen.placed(opts, () => structure.collide(this.#pen, { shape: 'cylinder', center: [0, h / 2, 0], radius, halfHeight: h / 2 }));
    return this;
  }

  solid(fn: (b: this) => void): this {
    structure.solid(this.#pen, () => fn(this));
    return this;
  }

  finish(): ModelData {
    const data = structure.finish(this.#pen);
    if (data.triangles > this.#budget) this.warnings.push(this.#overspent(data.triangles));
    if (this.warnings.length) data.warnings = this.warnings;
    return data;
  }

  #overspent(triangles: number): string {
    const top = [...this.#spent].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([name, n]) => `${name} ${Math.round((n / triangles) * 100)}%`).join(', ');
    const { call, triangles: most } = this.#largest;
    return `${triangles} triangles at LOD ${this.lod}, the budget is ${this.#budget}. Most went to ${top}.${call ? ` Largest single call: ${call} with ${most}.` : ''} Use fewer segments, instances for copies, and "if (b.detail)" for what only shows from near`;
  }
}

/** Runs a builder function and returns the finished data. While developing, the first warnings go to the console. */
export function buildModel(fn: (b: ModelBuilder) => void, opts: ModelBuilderOptions = {}): ModelData {
  const b = new ModelBuilder(opts);
  fn(b);
  const data = b.finish();
  if (data.warnings && import.meta.env?.DEV) console.warn(`Model "${opts.seed ?? fn.name}":\n  ${data.warnings.slice(0, 5).join('\n  ')}${data.warnings.length > 5 ? `\n  and ${data.warnings.length - 5} more` : ''}`);
  return data;
}
