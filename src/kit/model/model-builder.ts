import type {
  BoxOptions, ColliderShape, ExtrudeOptions, Lod, LoftSection, ModelBuilderApi, ModelData, ModelInstances, ModelLight,
  ModelAnchor, ModelNode, ModelSign, OpeningSpec, PrimitiveOptions, RenderClass, RoundOptions, Vec2, Vec3,
} from '@contracts';
import { SeededRng } from '../../core/math/rng.ts';
import { material, type MaterialDef } from '../materials/table.ts';
import { inset, openingOutline, oriented, triangulate } from './geometry2d.ts';
import { compose, decompose, determinant, identity, multiply, normalMatrix, point, toMatrix4, type Mat } from './matrix.ts';
import { creasedNormals, MeshBuffer, type NodeDraft } from './mesh-buffer.ts';

const CREASE_COS = Math.cos((40 * Math.PI) / 180);
const HALF_PI = Math.PI / 2;
const TAU = Math.PI * 2;

type Frame = Parameters<ModelBuilderApi['at']>[0];

export interface ModelBuilderOptions {
  lod?: Lod;
  seed?: string | number;
}

/** Reference implementation of the modelling language; see README.md for the cheat sheet. */
export class ModelBuilder implements ModelBuilderApi {
  readonly lod: Lod;
  readonly detail: boolean;

  readonly #rng: SeededRng;
  readonly #nodes: NodeDraft[] = [];
  readonly #instances: Array<{ node: NodeDraft; matrices: number[] }> = [];
  readonly #colliders: ColliderShape[] = [];
  readonly #lights: ModelLight[] = [];
  readonly #anchors: ModelAnchor[] = [];
  readonly #signs: ModelSign[] = [];

  /** Current frame -> current node. */
  #m: Mat = identity();
  #n: Float64Array = normalMatrix(this.#m);
  #flip = false;
  /** Current node -> model root, for colliders, lights and anchors. */
  #toRoot: Mat = identity();
  #node: NodeDraft;
  #mat: MaterialDef = material('plaster');
  #rgb: [number, number, number] = parseColor(this.#mat.tint);
  #uv = 1;
  #ao = 1;
  #capture: { positions: number[]; indices: number[] } | null = null;

  constructor(opts: ModelBuilderOptions = {}) {
    this.lod = opts.lod ?? 0;
    this.detail = this.lod === 0;
    this.#rng = new SeededRng(opts.seed ?? 'model');
    this.#node = this.#createNode('root', null, [0, 0, 0], [0, 0, 0]);
  }

  /* ------------------------------------------------------------ state */

  random(min = 0, max = 1): number {
    return this.#rng.range(min, max);
  }

  mat(id: string, tint?: string): this {
    this.#mat = material(id);
    this.#rgb = parseColor(tint ?? this.#mat.tint);
    return this;
  }

  tint(color: string): this {
    this.#rgb = parseColor(color);
    return this;
  }

  uvScale(k: number): this {
    this.#uv = k;
    return this;
  }

  ao(k: number): this {
    this.#ao = Math.min(1, Math.max(0, k));
    return this;
  }

  at(...args: [number, number, number, (b: this) => void] | [Frame, (b: this) => void]): this {
    let m: Mat;
    let fn: (b: this) => void;
    if (args.length === 4) {
      m = compose([args[0], args[1], args[2]], [0, 0, 0], [1, 1, 1]);
      fn = args[3];
    } else {
      const t = args[0] as Exclude<Frame, number>;
      const s = t.s ?? 1;
      m = compose([t.x ?? 0, t.y ?? 0, t.z ?? 0], [t.rx ?? 0, t.ry ?? 0, t.rz ?? 0], typeof s === 'number' ? [s, s, s] : s);
      fn = args[1];
    }
    return this.#scoped(multiply(this.#m, m), fn);
  }

  repeat(count: number, step: Vec3, fn: (b: this, i: number) => void): this {
    for (let i = 0; i < count; i++) this.at(step[0] * i, step[1] * i, step[2] * i, (b) => fn(b, i));
    return this;
  }

  ring(count: number, radius: number, fn: (b: this, i: number, angle: number) => void, opts: { start?: number; sweep?: number } = {}): this {
    const start = opts.start ?? HALF_PI;
    const sweep = opts.sweep ?? TAU;
    const full = Math.abs(sweep - TAU) < 1e-6;
    for (let i = 0; i < count; i++) {
      const a = start + (sweep * i) / (full ? count : Math.max(1, count - 1));
      this.at({ x: radius * Math.cos(a), z: -radius * Math.sin(a), ry: a - HALF_PI }, (b) => fn(b, i, a));
    }
    return this;
  }

  mirrorX(fn: (b: this, side: 1 | -1) => void): this {
    fn(this, 1);
    return this.at({ s: [-1, 1, 1] }, (b) => fn(b, -1));
  }

  node(name: string, pivot: Vec3, fn: (b: this) => void): this {
    if (this.#nodes.some((n) => n.name === name)) throw new Error(`Node "${name}" exists already`);
    const { position, rotation, scale } = decompose(this.#m);
    const world = point(this.#m, pivot[0], pivot[1], pivot[2]);
    const [node, m, toRoot] = [this.#node, this.#m, this.#toRoot];
    this.#node = this.#createNode(name, node.name, world, rotation);
    this.#toRoot = multiply(toRoot, compose(world, rotation, [1, 1, 1]));
    void position;
    this.#setMatrix(compose([0, 0, 0], [0, 0, 0], scale));
    this.#withState(() => fn(this));
    this.#node = node;
    this.#toRoot = toRoot;
    this.#setMatrix(m);
    return this;
  }

  instances(transforms: ReadonlyArray<{ x: number; y?: number; z: number; ry?: number; s?: number }>, fn: (b: this) => void): this {
    if (transforms.length === 0) return this;
    // A handful of copies, or a skyline model: plain geometry is cheaper than another draw call.
    if (transforms.length < 4 || this.lod === 2 || this.#capture) {
      for (const t of transforms) this.at(t, fn);
      return this;
    }
    const [node, m, toRoot] = [this.#node, this.#m, this.#toRoot];
    const marks = [this.#colliders.length, this.#lights.length, this.#anchors.length, this.#signs.length] as const;
    const template: NodeDraft = { name: `${node.name}#${this.#instances.length}`, parent: node.name, position: [0, 0, 0], rotation: [0, 0, 0], meshes: new Map() };
    this.#node = template;
    this.#toRoot = identity();
    this.#setMatrix(identity());
    this.#withState(() => fn(this));
    const local = {
      colliders: this.#colliders.splice(marks[0]), lights: this.#lights.splice(marks[1]),
      anchors: this.#anchors.splice(marks[2]), signs: this.#signs.splice(marks[3]),
    };
    this.#node = node;
    this.#toRoot = toRoot;
    this.#setMatrix(m);
    const matrices: number[] = [];
    for (const t of transforms) {
      const s = t.s ?? 1;
      const k = multiply(m, compose([t.x, t.y ?? 0, t.z], [0, t.ry ?? 0, 0], [s, s, s]));
      matrices.push(...toMatrix4(k));
      const root = multiply(toRoot, k);
      for (const c of local.colliders) this.#colliders.push(moveCollider(c, root));
      for (const l of local.lights) this.#lights.push({ ...l, position: point(root, ...l.position), direction: l.direction && rotate(root, l.direction) });
      for (const a of local.anchors) this.#anchors.push({ name: a.name, position: point(root, ...a.position), yaw: a.yaw + yawOf(root) });
      for (const g of local.signs) this.#signs.push({ ...g, corners: g.corners.map((c) => point(root, ...c)) as ModelSign['corners'] });
    }
    this.#instances.push({ node: template, matrices });
    return this;
  }

  /* ------------------------------------------------------------ primitives */

  box(w: number, h: number, d: number, opts: BoxOptions = {}): this {
    const [tx, tz] = opts.taper === undefined ? [1, 1] : typeof opts.taper === 'number' ? [opts.taper, opts.taper] : opts.taper;
    const skip = opts.skip ?? '';
    const [x, y, z] = [w / 2, h, d / 2];
    const bevel = this.detail ? Math.min(opts.bevel ?? 0, w / 2, h / 2, d / 2) : 0;
    return this.#placed(opts, () => {
      const p = (px: number, py: number, pz: number): Vec3 => [px * (1 + ((tx - 1) * py) / (h || 1)), py, pz * (1 + ((tz - 1) * py) / (h || 1))];
      if (bevel <= 0) {
        if (!skip.includes('f')) this.quad(p(x, 0, -z), p(-x, 0, -z), p(-x, y, -z), p(x, y, -z));
        if (!skip.includes('k')) this.quad(p(-x, 0, z), p(x, 0, z), p(x, y, z), p(-x, y, z));
        if (!skip.includes('r')) this.quad(p(x, 0, z), p(x, 0, -z), p(x, y, -z), p(x, y, z));
        if (!skip.includes('l')) this.quad(p(-x, 0, -z), p(-x, 0, z), p(-x, y, z), p(-x, y, -z));
        if (!skip.includes('t')) this.quad(p(-x, y, z), p(x, y, z), p(x, y, -z), p(-x, y, -z));
        if (!skip.includes('b')) this.quad(p(-x, 0, -z), p(x, 0, -z), p(x, 0, z), p(-x, 0, z));
        return;
      }
      const g = bevel;
      const pos: number[] = [];
      const idx: number[] = [];
      const vert = (v: Vec3): number => pos.push(...p(v[0], v[1], v[2])) / 3 - 1;
      const face = (...v: Vec3[]): void => {
        const ids = v.map(vert);
        for (let i = 1; i < ids.length - 1; i++) idx.push(ids[0]!, ids[i]!, ids[i + 1]!);
      };
      // Six inset faces, twelve edge strips, eight corner triangles.
      const [X, Z, x1, z1, y0, y1] = [x, z, x - g, z - g, g, y - g];
      face([x1, y0, -Z], [-x1, y0, -Z], [-x1, y1, -Z], [x1, y1, -Z]);
      face([-x1, y0, Z], [x1, y0, Z], [x1, y1, Z], [-x1, y1, Z]);
      face([X, y0, z1], [X, y0, -z1], [X, y1, -z1], [X, y1, z1]);
      face([-X, y0, -z1], [-X, y0, z1], [-X, y1, z1], [-X, y1, -z1]);
      face([-x1, y, z1], [x1, y, z1], [x1, y, -z1], [-x1, y, -z1]);
      face([-x1, 0, -z1], [x1, 0, -z1], [x1, 0, z1], [-x1, 0, z1]);
      face([X, y0, -z1], [x1, y0, -Z], [x1, y1, -Z], [X, y1, -z1]);
      face([-x1, y0, -Z], [-X, y0, -z1], [-X, y1, -z1], [-x1, y1, -Z]);
      face([x1, y0, Z], [X, y0, z1], [X, y1, z1], [x1, y1, Z]);
      face([-X, y0, z1], [-x1, y0, Z], [-x1, y1, Z], [-X, y1, z1]);
      face([x1, y1, -Z], [-x1, y1, -Z], [-x1, y, -z1], [x1, y, -z1]);
      face([-x1, y1, Z], [x1, y1, Z], [x1, y, z1], [-x1, y, z1]);
      face([X, y1, z1], [X, y1, -z1], [x1, y, -z1], [x1, y, z1]);
      face([-X, y1, -z1], [-X, y1, z1], [-x1, y, z1], [-x1, y, -z1]);
      face([-x1, y0, -Z], [x1, y0, -Z], [x1, 0, -z1], [-x1, 0, -z1]);
      face([x1, y0, Z], [-x1, y0, Z], [-x1, 0, z1], [x1, 0, z1]);
      face([X, y0, -z1], [X, y0, z1], [x1, 0, z1], [x1, 0, -z1]);
      face([-X, y0, z1], [-X, y0, -z1], [-x1, 0, -z1], [-x1, 0, z1]);
      for (const sx of [1, -1]) for (const sz of [1, -1]) {
        const top: Vec3[] = [[sx * X, y1, sz * z1], [sx * x1, y, sz * z1], [sx * x1, y1, sz * Z]];
        const low: Vec3[] = [[sx * X, y0, sz * z1], [sx * x1, y0, sz * Z], [sx * x1, 0, sz * z1]];
        face(...(sx * sz > 0 ? top.reverse() : top));
        face(...(sx * sz > 0 ? low.reverse() : low));
      }
      this.#facets(pos, idx, Math.cos((50 * Math.PI) / 180));
    });
  }

  cylinder(radius: number, h: number, opts: RoundOptions & { top?: number } = {}): this {
    return this.lathe([[radius, 0], [opts.top ?? radius, h]], opts);
  }

  cone(radius: number, h: number, opts: RoundOptions = {}): this {
    return this.lathe([[radius, 0], [0, h]], opts);
  }

  sphere(radius: number, opts: RoundOptions & { squash?: number } = {}): this {
    const n = Math.max(4, Math.round(this.#segments(opts) / 2));
    const k = opts.squash ?? 1;
    const profile = Array.from({ length: n + 1 }, (_, i) => {
      const a = (Math.PI * i) / n;
      return [i === 0 || i === n ? 0 : radius * Math.sin(a), radius * k * (1 - Math.cos(a))] as Vec2;
    });
    return this.lathe(profile, { ...opts, caps: false });
  }

  dome(radius: number, opts: RoundOptions & { rise?: number; ribs?: number } = {}): this {
    const rise = opts.rise ?? radius;
    const n = Math.max(3, Math.round(this.#segments(opts) / 4));
    const profile = Array.from({ length: n + 1 }, (_, i) => {
      const a = (HALF_PI * i) / n;
      return [i === n ? 0 : radius * Math.cos(a), rise * Math.sin(a)] as Vec2;
    });
    this.lathe(profile, { ...opts, caps: false });
    if (opts.ribs && this.detail) {
      const width = Math.min(0.12, (radius * TAU) / opts.ribs / 8);
      const lift = width * 0.45;
      return this.#placed(opts, () => {
        this.ring(opts.ribs!, 0, () => {
          for (let i = 0; i < n; i++) {
            const [r0, y0] = profile[i]!, [r1, y1] = profile[i + 1]!;
            const w0 = width * Math.max(0.25, r0 / radius), w1 = width * Math.max(0.25, r1 / radius);
            const up0: Vec2 = [(r0 / radius) * lift, (y0 / rise) * lift], up1: Vec2 = [(r1 / radius) * lift, (y1 / rise) * lift];
            const c0: Vec3 = [0, y0 + up0[1], -r0 - up0[0]], c1: Vec3 = [0, y1 + up1[1], -r1 - up1[0]];
            this.quad([w0, y0, -r0], c0, c1, [w1, y1, -r1]);
            this.quad(c0, [-w0, y0, -r0], [-w1, y1, -r1], c1);
          }
        });
      });
    }
    return this;
  }

  torus(radius: number, tube: number, opts: RoundOptions = {}): this {
    const n = Math.max(6, Math.round(this.#segments(opts) / 2));
    const profile = Array.from({ length: n + 1 }, (_, i) => {
      const a = (TAU * i) / n;
      return [radius + tube * Math.sin(a), tube * (1 - Math.cos(a))] as Vec2;
    });
    return this.lathe(profile, { ...opts, caps: false });
  }

  lathe(profile: readonly Vec2[], opts: RoundOptions = {}): this {
    const n = this.#segments(opts);
    const sweep = opts.sweep ?? TAU;
    const start = opts.start ?? HALF_PI + (opts.flat ? sweep / n / 2 : 0);
    const flat = opts.flat ?? false;
    return this.#placed(opts, () => {
      let run = 0;
      const seg = profile.slice(1).map((b, i) => {
        const a = profile[i]!;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const s = { a, b, l, v0: run, v1: run + l, nr: l ? (b[1] - a[1]) / l : 0, ny: l ? -(b[0] - a[0]) / l : 1 };
        run += l;
        return s;
      }).filter((s) => s.l > 1e-9);
      const joined = (p: (typeof seg)[number], q: (typeof seg)[number] | undefined): Vec2 => {
        if (!q || p.nr * q.nr + p.ny * q.ny < CREASE_COS) return [p.nr, p.ny];
        const l = Math.hypot(p.nr + q.nr, p.ny + q.ny) || 1;
        return [(p.nr + q.nr) / l, (p.ny + q.ny) / l];
      };
      const first = profile[0]!, last = profile[profile.length - 1]!;
      const closed = Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-9;
      seg.forEach((s, i) => {
        const n0 = joined(s, seg[i - 1] ?? (closed ? seg[seg.length - 1] : undefined));
        const n1 = joined(s, seg[i + 1] ?? (closed ? seg[0] : undefined));
        const uScale = Math.max(s.a[0], s.b[0]);
        for (let k = 0; k < n; k++) {
          const a0 = start + (sweep * k) / n, a1 = start + (sweep * (k + 1)) / n, am = (a0 + a1) / 2;
          const corner = (p: Vec2, nn: Vec2, a: number, v: number): number => {
            const na = flat ? am : a;
            return this.#vertex(p[0] * Math.cos(a), p[1], -p[0] * Math.sin(a), nn[0] * Math.cos(na), nn[1], -nn[0] * Math.sin(na), (a - start) * uScale, v);
          };
          const [f0, f1] = flat ? [[s.nr, s.ny] as Vec2, [s.nr, s.ny] as Vec2] : [n0, n1];
          const A = corner(s.a, f0, s.a[0] === 0 ? am : a0, s.v0), D = corner(s.b, f1, s.b[0] === 0 ? am : a0, s.v1);
          if (s.a[0] === 0) this.#triangle(A, corner(s.b, f1, a1, s.v1), D);
          else if (s.b[0] === 0) this.#triangle(A, corner(s.a, f0, a1, s.v0), D);
          else {
            const B = corner(s.a, f0, a1, s.v0), C = corner(s.b, f1, a1, s.v1);
            this.#triangle(A, B, C);
            this.#triangle(A, C, D);
          }
        }
      });
      if (opts.caps === false || closed) return;
      const cap = (p: Vec2, up: 1 | -1): void => {
        if (p[0] <= 1e-9) return;
        const c = this.#vertex(0, p[1], 0, 0, up, 0, 0, 0);
        const rim = Array.from({ length: n + 1 }, (_, k) => {
          const a = start + (sweep * k) / n;
          return this.#vertex(p[0] * Math.cos(a), p[1], -p[0] * Math.sin(a), 0, up, 0, p[0] * Math.cos(a), p[0] * Math.sin(a));
        });
        for (let k = 0; k < n; k++) up > 0 ? this.#triangle(c, rim[k]!, rim[k + 1]!) : this.#triangle(c, rim[k + 1]!, rim[k]!);
      };
      const rising = last[1] >= first[1];
      cap(first, rising ? -1 : 1);
      cap(last, rising ? 1 : -1);
    });
  }

  extrude(outline: readonly Vec2[], h: number, opts: ExtrudeOptions = {}): this {
    // Work in (x, -z) so that counter-clockwise means the same as on a map.
    const outer = oriented(outline.map(([x, z]) => [x, -z] as Vec2), true);
    const holes = (opts.holes ?? []).map((hole) => oriented(hole.map(([x, z]) => [x, -z] as Vec2), false));
    const caps = opts.caps ?? 'both';
    const k = opts.taper ?? 1;
    const bevel = this.detail ? Math.min(opts.bevel ?? 0, h / 2) : 0;
    const wall = h - bevel;
    return this.#placed(opts, () => {
      const lift = (p: Vec2, y: number): Vec3 => {
        const s = 1 + ((k - 1) * y) / (h || 1);
        return [p[0] * s, y, -p[1] * s];
      };
      const side = (ring: readonly Vec2[], y0: number, y1: number, top: readonly Vec2[]): void => {
        const pos: number[] = [], idx: number[] = [], uv: number[] = [];
        let u = 0;
        for (let i = 0; i < ring.length; i++) {
          const j = (i + 1) % ring.length;
          const a = ring[i]!, b = ring[j]!;
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
          const base = pos.length / 3;
          pos.push(...lift(a, y0), ...lift(b, y0), ...lift(top[j]!, y1), ...lift(top[i]!, y1));
          uv.push(u, y0, u + l, y0, u + l, y1, u, y1);
          idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
          u += l;
        }
        this.#facets(pos, idx, opts.smooth ? CREASE_COS : 0.9999, uv);
      };
      side(outer, 0, wall, outer);
      const topRing = bevel > 0 ? inset(outer, bevel) : outer;
      if (bevel > 0) side(outer, wall, h, topRing);
      for (const hole of holes) side(hole, 0, h, hole);
      const lid = (ring: readonly Vec2[], y: number, up: boolean): void => {
        const tris = triangulate(ring, holes);
        const all = [ring, ...holes].flat();
        const ids = all.map((p) => this.#vertex(...lift(p, y), 0, up ? 1 : -1, 0, p[0], p[1]));
        for (let i = 0; i < tris.length; i += 3) {
          const [a, b, c] = [ids[tris[i]!]!, ids[tris[i + 1]!]!, ids[tris[i + 2]!]!];
          up ? this.#triangle(a, b, c) : this.#triangle(a, c, b);
        }
      };
      if (caps === 'both' || caps === 'top') lid(topRing, h, true);
      if (caps === 'both' || caps === 'bottom') lid(outer, 0, false);
    });
  }

  sweep(profile: readonly Vec2[], path: readonly Vec3[], opts: { closed?: boolean; capEnds?: boolean; smooth?: boolean } = {}): this {
    const n = path.length;
    if (n < 2) throw new Error('sweep needs a path of at least 2 points');
    const segs = opts.closed ? n : n - 1;
    const right: Vec2[] = [];
    const lens: number[] = [];
    for (let i = 0; i < segs; i++) {
      const a = path[i]!, b = path[(i + 1) % n]!;
      const [dx, dz] = [b[0] - a[0], b[2] - a[2]];
      const l = Math.hypot(dx, dz) || 1e-9;
      right.push([-dz / l, dx / l]);
      lens.push(Math.hypot(dx, b[1] - a[1], dz));
    }
    const mitre = path.map((_, i): Vec2 => {
      const p = i > 0 ? right[i - 1]! : opts.closed ? right[segs - 1]! : right[0]!;
      const q = i < segs ? right[i]! : opts.closed ? right[0]! : right[segs - 1]!;
      const k = 1 + p[0] * q[0] + p[1] * q[1];
      return k < 0.2 ? q : [(p[0] + q[0]) / k, (p[1] + q[1]) / k];
    });
    const place = (i: number, [px, py]: Vec2): Vec3 => {
      const o = path[i]!, m = mitre[i]!;
      return [o[0] + m[0] * px, o[1] + py, o[2] + m[1] * px];
    };
    const pos: number[] = [], idx: number[] = [], uv: number[] = [];
    let u = 0;
    for (let i = 0; i < segs; i++) {
      const j = (i + 1) % n;
      let v = 0;
      for (let k = 0; k < profile.length - 1; k++) {
        const a = profile[k]!, b = profile[k + 1]!;
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const base = pos.length / 3;
        pos.push(...place(i, a), ...place(j, a), ...place(j, b), ...place(i, b));
        uv.push(u, v, u + lens[i]!, v, u + lens[i]!, v + l, u, v + l);
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        v += l;
      }
      u += lens[i]!;
    }
    this.#facets(pos, idx, opts.smooth ? CREASE_COS : 0.9999, uv);
    if (opts.capEnds && !opts.closed) {
      const ring = profile.slice();
      const tris = triangulate(ring);
      for (const [i, front] of [[0, true], [n - 1, false]] as const) {
        const pts = ring.map((p) => place(i, p));
        for (let t = 0; t < tris.length; t += 3) {
          const [a, b, c] = [pts[tris[t]!]!, pts[tris[t + 1]!]!, pts[tris[t + 2]!]!];
          // Triangles run counter-clockwise in (outwards, up), which looks back along the path.
          front ? this.tri(a, b, c) : this.tri(a, c, b);
        }
      }
    }
    return this;
  }

  tube(path: readonly Vec3[], radius: number, opts: { segments?: number; closed?: boolean } = {}): this {
    const sides = Math.max(3, this.lod === 0 ? (opts.segments ?? 8) : Math.min(opts.segments ?? 8, this.lod === 1 ? 5 : 3));
    const n = path.length;
    if (n < 2) throw new Error('tube needs a path of at least 2 points');
    const dir = (i: number): Vec3 => {
      const a = path[opts.closed ? (i + n - 1) % n : Math.max(0, i - 1)]!, b = path[opts.closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!;
      return normalize([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    };
    let normal: Vec3 | null = null;
    const rings: Array<{ c: Vec3; u: Vec3; v: Vec3; s: number }> = [];
    let s = 0;
    for (let i = 0; i < (opts.closed ? n + 1 : n); i++) {
      const d = dir(i % n);
      const ref: Vec3 = normal ?? (Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
      const u = normalize(cross(d, cross(ref, d)));
      normal = u;
      const c = path[i % n]!;
      if (i > 0) s += Math.hypot(c[0] - rings[i - 1]!.c[0], c[1] - rings[i - 1]!.c[1], c[2] - rings[i - 1]!.c[2]);
      rings.push({ c, u, v: cross(d, u), s });
    }
    const at = (r: (typeof rings)[number], k: number): number => {
      const a = (TAU * k) / sides;
      const [cu, cv] = [Math.cos(a), Math.sin(a)];
      const nx = r.u[0] * cu + r.v[0] * cv, ny = r.u[1] * cu + r.v[1] * cv, nz = r.u[2] * cu + r.v[2] * cv;
      return this.#vertex(r.c[0] + nx * radius, r.c[1] + ny * radius, r.c[2] + nz * radius, nx, ny, nz, a * radius, r.s);
    };
    for (let i = 0; i < rings.length - 1; i++) {
      for (let k = 0; k < sides; k++) {
        const [a, b, c, d] = [at(rings[i]!, k), at(rings[i]!, k + 1), at(rings[i + 1]!, k + 1), at(rings[i + 1]!, k)];
        this.#triangle(a, b, c);
        this.#triangle(a, c, d);
      }
    }
    if (!opts.closed && radius > 0.02 && this.lod < 2) {
      for (const [r, k] of [[rings[0]!, -1], [rings[rings.length - 1]!, 1]] as const) {
        const pts = Array.from({ length: sides }, (_, i): Vec3 => {
          const a = (TAU * i) / sides;
          return [0, 1, 2].map((q) => r.c[q]! + (r.u[q]! * Math.cos(a) + r.v[q]! * Math.sin(a)) * radius) as unknown as Vec3;
        });
        this.polygon(k > 0 ? pts : pts.reverse());
      }
    }
    return this;
  }

  loft(sections: readonly LoftSection[], opts: { smooth?: boolean; capStart?: boolean; capEnd?: boolean; closed?: boolean } = {}): this {
    if (sections.length < 2) throw new Error('loft needs at least 2 sections');
    const count = sections[0]!.outline.length;
    for (const s of sections) if (s.outline.length !== count) throw new Error(`loft: every section needs ${count} points, got ${s.outline.length}`);
    const ordered = sections[0]!.z <= sections[sections.length - 1]!.z ? sections : [...sections].reverse();
    let area = 0;
    for (const s of ordered) for (let i = 0, j = count - 1; i < count; j = i++) area += s.outline[j]![0] * s.outline[i]![1] - s.outline[i]![0] * s.outline[j]![1];
    const ccw = area >= 0;
    const ringOf = (s: LoftSection): readonly Vec2[] => (ccw ? s.outline : [...s.outline].reverse());
    const edges = opts.closed === false ? count - 1 : count;
    const pos: number[] = [], idx: number[] = [], uv: number[] = [];
    for (let i = 0; i < ordered.length - 1; i++) {
      const s0 = ordered[i]!, s1 = ordered[i + 1]!, r0 = ringOf(s0), r1 = ringOf(s1);
      let u = 0;
      for (let k = 0; k < edges; k++) {
        const j = (k + 1) % count;
        const l = Math.hypot(r0[j]![0] - r0[k]![0], r0[j]![1] - r0[k]![1]);
        const base = pos.length / 3;
        pos.push(r0[k]![0], r0[k]![1], s0.z, r0[j]![0], r0[j]![1], s0.z, r1[j]![0], r1[j]![1], s1.z, r1[k]![0], r1[k]![1], s1.z);
        uv.push(u, s0.z, u + l, s0.z, u + l, s1.z, u, s1.z);
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
        u += l;
      }
    }
    this.#facets(pos, idx, opts.smooth === false ? 0.9999 : CREASE_COS, uv);
    const cap = (s: LoftSection, front: boolean): void => {
      const ring = oriented(s.outline, true);
      const tris = triangulate(ring);
      const pts = ring.map(([x, y]): Vec3 => [x, y, s.z]);
      for (let t = 0; t < tris.length; t += 3) {
        const [a, b, c] = [pts[tris[t]!]!, pts[tris[t + 1]!]!, pts[tris[t + 2]!]!];
        front ? this.tri(a, c, b) : this.tri(a, b, c);
      }
    };
    if (opts.capStart !== false && opts.closed !== false) cap(ordered[0]!, true);
    if (opts.capEnd !== false && opts.closed !== false) cap(ordered[ordered.length - 1]!, false);
    return this;
  }

  cable(a: Vec3, b: Vec3, sag: number, radius: number, segments = 16): this {
    const n = Math.max(2, this.lod === 0 ? segments : Math.ceil(segments / (this.lod * 2)));
    return this.tube(Array.from({ length: n + 1 }, (_, i): Vec3 => {
      const t = i / n;
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t];
    }), radius, { segments: 6 });
  }

  tri(a: Vec3, b: Vec3, c: Vec3): this {
    return this.polygon([a, b, c]);
  }

  quad(a: Vec3, b: Vec3, c: Vec3, d: Vec3): this {
    const n = newell([a, b, c, d]);
    if (!n) return this;
    const w = Math.max(dist(a, b), dist(d, c)), h = Math.max(dist(a, d), dist(b, c));
    const [A, B, C, D] = [
      this.#vertex(...a, ...n, 0, 0), this.#vertex(...b, ...n, w, 0), this.#vertex(...c, ...n, w, h), this.#vertex(...d, ...n, 0, h),
    ];
    if (dist(a, b) > 1e-9) this.#triangle(A, B, C);
    if (dist(c, d) > 1e-9) this.#triangle(A, C, D);
    return this;
  }

  polygon(points: readonly Vec3[]): this {
    const n = newell(points);
    if (!n) return this;
    const u = normalize(Math.abs(n[1]) > 0.9 ? cross([0, 0, 1], n) : cross([0, 1, 0], n));
    const v = cross(n, u);
    const flat = points.map((p): Vec2 => [dot(p, u), dot(p, v)]);
    const ids = points.map((p, i) => this.#vertex(...p, ...n, flat[i]![0], flat[i]![1]));
    if (points.length === 3) {
      this.#triangle(ids[0]!, ids[1]!, ids[2]!);
      return this;
    }
    const tris = triangulate(flat);
    for (let i = 0; i < tris.length; i += 3) this.#triangle(ids[tris[i]!]!, ids[tris[i + 1]!]!, ids[tris[i + 2]!]!);
    return this;
  }

  roof(kind: 'hip' | 'gable' | 'pyramid' | 'shed', w: number, d: number, h: number, opts: PrimitiveOptions & { overhang?: number; thickness?: number } = {}): this {
    const o = opts.overhang ?? 0.3;
    const t = this.lod === 2 ? 0 : (opts.thickness ?? 0.12);
    // The ridge runs along the longer side.
    const turn = d > w && kind !== 'shed' && kind !== 'pyramid';
    const [W, D] = turn ? [d, w] : [w, d];
    const [x, z] = [W / 2 + o, D / 2 + o];
    const drop = (h * o) / (kind === 'shed' ? D : D / 2);
    return this.#placed(opts, () => this.at({ ry: turn ? HALF_PI : 0 }, () => {
      const [e, y] = [-drop, h];
      const fl: Vec3 = [x, e, -z], fr: Vec3 = [-x, e, -z], br: Vec3 = [-x, e, z], bl: Vec3 = [x, e, z];
      const low = (p: Vec3): Vec3 => [p[0], p[1] - t, p[2]];
      if (kind === 'shed') {
        const tr: Vec3 = [-x, y + drop, z], tl: Vec3 = [x, y + drop, z];
        this.quad(fl, fr, tr, tl);
        if (t > 0) this.quad(low(fl), low(fr), fr, fl).quad(low(tr), low(tl), tl, tr).quad(low(fr), low(tr), tr, fr).quad(low(tl), low(fl), fl, tl).quad(low(tl), low(tr), low(fr), low(fl));
        return;
      }
      const r = kind === 'gable' ? x : kind === 'hip' ? Math.max(0, x - z) : 0;
      const a: Vec3 = [r, y, 0], b: Vec3 = [-r, y, 0];
      if (r > 0) {
        this.quad(fl, fr, b, a).quad(br, bl, a, b);
        if (kind === 'hip') this.tri(bl, fl, a).tri(fr, br, b);
        else this.tri(bl, fl, a).tri(fr, br, b);
      } else {
        this.tri(fl, fr, a).tri(br, bl, a).tri(bl, fl, a).tri(fr, br, a);
      }
      if (t > 0) {
        this.quad(low(fl), low(fr), fr, fl).quad(low(br), low(bl), bl, br).quad(low(fr), low(br), br, fr).quad(low(bl), low(fl), fl, bl);
        this.quad(low(bl), low(br), low(fr), low(fl));
      }
    }));
  }

  wall(length: number, h: number, thickness: number, openings: readonly OpeningSpec[] = [], opts: PrimitiveOptions & { glass?: string; frame?: string; reveal?: number } = {}): this {
    const reveal = Math.min(thickness, opts.reveal ?? 0.22);
    // (s, y) as seen from outside: s runs to the right, which is -x in the model frame.
    const to = (s: number, y: number, z: number): Vec3 => [length / 2 - s, y, z];
    const outlines = openings.map((o) => openingOutline(o.w, o.h, o.shape, this.lod === 0 ? 12 : 6).map(([x, y]) => [o.x + x, o.y + y] as Vec2));
    return this.#placed(opts, () => {
      if (this.lod === 0) {
        const outer: Vec2[] = [[0, 0], [length, 0], [length, h], [0, h]];
        const holes = outlines.map((p) => oriented(p, false));
        const tris = triangulate(outer, holes);
        const all = [outer, ...holes].flat();
        const ids = all.map(([s, y]) => this.#vertex(...to(s, y, 0), 0, 0, -1, s, y));
        for (let i = 0; i < tris.length; i += 3) this.#triangle(ids[tris[i]!]!, ids[tris[i + 1]!]!, ids[tris[i + 2]!]!);
        for (const ring of outlines) {
          const pos: number[] = [], idx: number[] = [];
          for (let i = 0; i < ring.length; i++) {
            const a = ring[i]!, b = ring[(i + 1) % ring.length]!;
            const base = pos.length / 3;
            pos.push(...to(b[0], b[1], 0), ...to(a[0], a[1], 0), ...to(a[0], a[1], reveal), ...to(b[0], b[1], reveal));
            idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
          }
          this.#facets(pos, idx, CREASE_COS);
        }
      } else {
        this.quad(to(0, 0, 0), to(length, 0, 0), to(length, h, 0), to(0, h, 0));
      }
      this.quad(to(0, h, 0), to(length, h, 0), to(length, h, thickness), to(0, h, thickness));
      if (this.lod === 0) {
        this.quad(to(length, 0, 0), to(length, 0, thickness), to(length, h, thickness), to(length, h, 0));
        this.quad(to(0, 0, thickness), to(0, 0, 0), to(0, h, 0), to(0, h, thickness));
      }
      this.#withState(() => {
        const glassZ = this.lod === 0 ? reveal : -0.02;
        if (opts.glass !== 'none') {
          this.mat(opts.glass ?? 'window');
          for (const ring of outlines) this.polygon(ring.map(([s, y]) => to(s, y, glassZ)));
        }
        if (this.lod === 0 && opts.frame !== 'none') {
          this.mat(opts.frame ?? 'wood-painted');
          openings.forEach((o, i) => {
            const ring = outlines[i]!;
            const f = Math.min(0.07, o.w * 0.12);
            const inner = inset(ring, f);
            for (let k = 0; k < ring.length; k++) {
              const j = (k + 1) % ring.length;
              this.quad(to(...ring[k]!, glassZ - 0.03), to(...ring[j]!, glassZ - 0.03), to(...inner[j]!, glassZ - 0.03), to(...inner[k]!, glassZ - 0.03));
            }
            if (o.shape === 'circle') return;
            const bar = (s: number, y: number, w: number, hh: number): void => void this.at(...to(s, y, glassZ - 0.025), (b) => b.box(w, hh, 0.03, { skip: 'kb' }));
            if (o.w > 0.7) bar(o.x, o.y + f, 0.05, o.h - f * 2);
            if (o.h > 1.4) bar(o.x, o.y + o.h * 0.68, o.w - f * 2, 0.05);
          });
        }
      });
    });
  }

  arch(w: number, h: number, depth: number, opts: PrimitiveOptions & { shape?: 'round' | 'pointed' | 'ogee' | 'segmental'; pier?: number; top?: number } = {}): this {
    const pier = opts.pier ?? 0.5;
    const top = opts.top ?? 0.5;
    const [W, H] = [w / 2 + pier, h + top];
    // Opening curve without its sill, from the right foot over the crown to the left foot.
    const curve = openingOutline(w, h, opts.shape ?? 'round', this.lod === 0 ? 16 : this.lod === 1 ? 8 : 4).slice(1);
    const left = curve[curve.length - 1]!;
    if (left[1] > 1e-6) curve.push([-w / 2, 0]);
    return this.#placed(opts, () => {
      const outline: Vec2[] = [[W, 0], [W, H], [-W, H], [-W, 0], ...[...curve].reverse()];
      const ring = oriented(outline, true);
      const tris = triangulate(ring);
      for (const [z, nz] of [[-depth / 2, -1], [depth / 2, 1]] as const) {
        const ids = ring.map(([x, y]) => this.#vertex(x, y, z, 0, 0, nz, x, y));
        for (let i = 0; i < tris.length; i += 3) {
          const [a, b, c] = [ids[tris[i]!]!, ids[tris[i + 1]!]!, ids[tris[i + 2]!]!];
          nz > 0 ? this.#triangle(a, b, c) : this.#triangle(a, c, b);
        }
      }
      const pos: number[] = [], idx: number[] = [];
      for (let i = 0; i < curve.length - 1; i++) {
        const a = curve[i]!, b = curve[i + 1]!;
        const base = pos.length / 3;
        pos.push(a[0], a[1], depth / 2, a[0], a[1], -depth / 2, b[0], b[1], -depth / 2, b[0], b[1], depth / 2);
        idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
      }
      this.#facets(pos, idx, CREASE_COS);
      const z = depth / 2;
      this.quad([W, 0, z], [W, 0, -z], [W, H, -z], [W, H, z]);
      this.quad([-W, 0, -z], [-W, 0, z], [-W, H, z], [-W, H, -z]);
      this.quad([-W, H, z], [W, H, z], [W, H, -z], [-W, H, -z]);
    });
  }

  stairs(w: number, rise: number, run: number, steps: number, opts: PrimitiveOptions & { solid?: boolean } = {}): this {
    const x = w / 2;
    return this.#placed(opts, () => {
      if (this.lod === 2) {
        this.quad([x, 0, 0], [-x, 0, 0], [-x, rise * steps, run * steps], [x, rise * steps, run * steps]);
        return;
      }
      for (let i = 0; i < steps; i++) {
        const [y0, y1, z0, z1] = [rise * i, rise * (i + 1), run * i, run * (i + 1)];
        this.quad([x, y0, z0], [-x, y0, z0], [-x, y1, z0], [x, y1, z0]);
        this.quad([x, y1, z0], [-x, y1, z0], [-x, y1, z1], [x, y1, z1]);
      }
      const end = run * steps, H = rise * steps;
      const profile: Vec2[] = [];
      for (let i = 0; i < steps; i++) profile.push([run * i, rise * i], [run * i, rise * (i + 1)]);
      profile.push([end, H], ...((opts.solid ?? true) ? ([[end, 0]] as Vec2[]) : ([[end, H - rise * 1.6], [run * 0.8, 0]] as Vec2[])));
      this.polygon(profile.map(([z, y]): Vec3 => [-x, y, z]).reverse());
      this.polygon(profile.map(([z, y]): Vec3 => [x, y, z]));
      if (opts.solid ?? true) this.quad([-x, 0, end], [x, 0, end], [x, H, end], [-x, H, end]);
      else this.quad([-x, 0, run * 0.8], [x, 0, run * 0.8], [x, H - rise * 1.6, end], [-x, H - rise * 1.6, end]);
    });
  }

  mesh(positions: ArrayLike<number>, indices: ArrayLike<number>, opts: { normals?: ArrayLike<number>; uvs?: ArrayLike<number>; smooth?: boolean } = {}): this {
    if (!opts.normals) return this.#facets(positions, indices, opts.smooth === false ? 0.9999 : CREASE_COS, opts.uvs);
    const nr = opts.normals;
    const base = Array.from({ length: positions.length / 3 }, (_, i) => this.#vertex(
      positions[i * 3]!, positions[i * 3 + 1]!, positions[i * 3 + 2]!, nr[i * 3]!, nr[i * 3 + 1]!, nr[i * 3 + 2]!,
      opts.uvs?.[i * 2] ?? positions[i * 3]!, opts.uvs?.[i * 2 + 1] ?? positions[i * 3 + 1]!,
    ));
    for (let i = 0; i < indices.length; i += 3) this.#triangle(base[indices[i]!]!, base[indices[i + 1]!]!, base[indices[i + 2]!]!);
    return this;
  }

  /* ------------------------------------------------------------ meaning */

  sign(text: string, w: number, h: number, opts: PrimitiveOptions & Partial<Omit<ModelSign, 'text' | 'corners'>> = {}): this {
    if (this.lod === 2) return this;
    return this.#placed(opts, () => {
      const root = multiply(this.#toRoot, this.#m);
      this.#signs.push({
        text,
        corners: [point(root, w / 2, 0, 0), point(root, -w / 2, 0, 0), point(root, -w / 2, h, 0), point(root, w / 2, h, 0)],
        background: opts.background ?? '#1d3b6b', color: opts.color ?? '#ffffff', font: opts.font ?? 'sans', glow: opts.glow ?? 0.4,
      });
    });
  }

  light(at: Vec3, opts: Partial<Omit<ModelLight, 'position'>>): this {
    const root = multiply(this.#toRoot, this.#m);
    this.#lights.push({
      color: '#ffd9a0', intensity: 60, range: 12, when: 'night', ...opts,
      position: point(root, ...at), direction: opts.direction && rotate(root, opts.direction),
    });
    return this;
  }

  anchor(name: string, at: Vec3, yaw = 0): this {
    const root = multiply(this.#toRoot, this.#m);
    this.#anchors.push({ name, position: point(root, ...at), yaw: yaw + yawOf(root) });
    return this;
  }

  collide(shape: ColliderShape): this {
    this.#colliders.push(moveCollider(shape, multiply(this.#toRoot, this.#m)));
    return this;
  }

  collideBox(w: number, h: number, d: number, opts: PrimitiveOptions = {}): this {
    return this.#placed(opts, () => this.collide({ shape: 'box', center: [0, h / 2, 0], halfExtents: [w / 2, h / 2, d / 2] }));
  }

  collideCylinder(radius: number, h: number, opts: PrimitiveOptions = {}): this {
    return this.#placed(opts, () => this.collide({ shape: 'cylinder', center: [0, h / 2, 0], radius, halfHeight: h / 2 }));
  }

  solid(fn: (b: this) => void): this {
    if (this.#capture) {
      fn(this);
      return this;
    }
    const capture = (this.#capture = { positions: [] as number[], indices: [] as number[] });
    try {
      fn(this);
    } finally {
      this.#capture = null;
    }
    if (capture.indices.length) this.#colliders.push({ shape: 'mesh', positions: Float32Array.from(capture.positions), indices: Uint32Array.from(capture.indices) });
    return this;
  }

  /* ------------------------------------------------------------ result */

  finish(): ModelData {
    const freeze = (n: NodeDraft): ModelNode => ({
      name: n.name, parent: n.parent, position: n.position, rotation: n.rotation,
      meshes: Object.fromEntries([...n.meshes].map(([cls, buf]) => [cls, buf.toData()])),
    });
    const min: [number, number, number] = [Infinity, Infinity, Infinity], max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
    let triangles = 0;
    const roots = new Map<string, Mat>();
    for (const n of this.#nodes) {
      const parent = n.parent === null ? identity() : roots.get(n.parent)!;
      roots.set(n.name, multiply(parent, compose(n.position, n.rotation, [1, 1, 1])));
    }
    const grow = (n: NodeDraft, m: Mat): void => {
      for (const buf of n.meshes.values()) {
        triangles += buf.indices.length / 3;
        for (let i = 0; i < buf.positions.length; i += 3) {
          const p = point(m, buf.positions[i]!, buf.positions[i + 1]!, buf.positions[i + 2]!);
          for (let k = 0; k < 3; k++) {
            if (p[k]! < min[k]!) min[k] = p[k]!;
            if (p[k]! > max[k]!) max[k] = p[k]!;
          }
        }
      }
    };
    for (const n of this.#nodes) grow(n, roots.get(n.name)!);
    const instances: ModelInstances[] = this.#instances.map(({ node, matrices }) => {
      for (let i = 0; i < matrices.length; i += 16) {
        const m = Float64Array.of(...[0, 1, 2, 4, 5, 6, 8, 9, 10, 12, 13, 14].map((k) => matrices[i + k]!));
        grow(node, multiply(roots.get(node.parent!)!, m));
      }
      return { node: freeze(node), matrices: Float32Array.from(matrices) };
    });
    return {
      nodes: this.#nodes.map(freeze), instances, colliders: this.#colliders, lights: this.#lights, anchors: this.#anchors, signs: this.#signs,
      bounds: Number.isFinite(min[0]) ? { min, max } : { min: [0, 0, 0], max: [0, 0, 0] },
      triangles,
    };
  }

  /* ------------------------------------------------------------ internals */

  #createNode(name: string, parent: string | null, position: Vec3, rotation: Vec3): NodeDraft {
    const node: NodeDraft = { name, parent, position, rotation, meshes: new Map() };
    this.#nodes.push(node);
    return node;
  }

  #setMatrix(m: Mat): void {
    this.#m = m;
    this.#n = normalMatrix(m);
    this.#flip = determinant(m) < 0;
  }

  /** Material, tint, uv scale and shade changed inside `fn` do not leak out. */
  #withState(fn: () => void): void {
    const [mat, rgb, uv, ao] = [this.#mat, this.#rgb, this.#uv, this.#ao];
    fn();
    [this.#mat, this.#rgb, this.#uv, this.#ao] = [mat, rgb, uv, ao];
  }

  #scoped(m: Mat, fn: (b: this) => void): this {
    const saved = this.#m;
    this.#setMatrix(m);
    this.#withState(() => fn(this));
    this.#setMatrix(saved);
    return this;
  }

  #placed(o: PrimitiveOptions, fn: () => void): this {
    if (!o.x && !o.y && !o.z && !o.ry) {
      fn();
      return this;
    }
    return this.#scoped(multiply(this.#m, compose([o.x ?? 0, o.y ?? 0, o.z ?? 0], [0, o.ry ?? 0, 0], [1, 1, 1])), fn);
  }

  #segments(opts: RoundOptions): number {
    const n = opts.segments ?? 24;
    if (opts.flat || n <= 8) return Math.max(3, n);
    return this.lod === 0 ? n : this.lod === 1 ? Math.max(8, Math.round(n / 2)) : Math.max(6, Math.round(n / 4));
  }

  #vertex(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number): number {
    const m = this.#m, k = this.#n;
    const p = point(m, x, y, z);
    if (!Number.isFinite(p[0] + p[1] + p[2])) throw new Error(`Bad vertex (${x}, ${y}, ${z}) in node "${this.#node.name}", material "${this.#mat.id}"`);
    const ax = k[0]! * nx + k[3]! * ny + k[6]! * nz, ay = k[1]! * nx + k[4]! * ny + k[7]! * nz, az = k[2]! * nx + k[5]! * ny + k[8]! * nz;
    const l = Math.hypot(ax, ay, az) || 1;
    let buf = this.#node.meshes.get(this.#mat.renderClass);
    if (!buf) this.#node.meshes.set(this.#mat.renderClass, (buf = new MeshBuffer()));
    buf.positions.push(p[0], p[1], p[2]);
    buf.normals.push(ax / l, ay / l, az / l);
    buf.uvs.push(u * this.#uv, v * this.#uv);
    buf.colors.push(this.#rgb[0], this.#rgb[1], this.#rgb[2], Math.round(this.#ao * 255));
    buf.materials.push(this.#mat.index);
    return buf.vertexCount - 1;
  }

  #triangle(a: number, b: number, c: number): void {
    const buf = this.#node.meshes.get(this.#mat.renderClass)!;
    if (this.#flip) [b, c] = [c, b];
    buf.indices.push(a, b, c);
    if (this.#capture) {
      const base = this.#capture.positions.length / 3;
      for (const i of [a, b, c]) this.#capture.positions.push(...point(this.#toRoot, buf.positions[i * 3]!, buf.positions[i * 3 + 1]!, buf.positions[i * 3 + 2]!));
      this.#capture.indices.push(base, base + 1, base + 2);
    }
  }

  /** Emits indexed triangles with normals computed from the crease angle. */
  #facets(positions: ArrayLike<number>, indices: ArrayLike<number>, creaseCos: number, uvs?: ArrayLike<number>): this {
    const normals = creasedNormals(positions, indices, creaseCos);
    const cache = new Map<string, number>();
    const corner = (i: number): number => {
      const v = indices[i]!;
      const [nx, ny, nz] = [normals[i * 3]!, normals[i * 3 + 1]!, normals[i * 3 + 2]!];
      const key = `${v},${Math.round(nx * 500)},${Math.round(ny * 500)},${Math.round(nz * 500)}`;
      let id = cache.get(key);
      if (id === undefined) {
        const [x, y, z] = [positions[v * 3]!, positions[v * 3 + 1]!, positions[v * 3 + 2]!];
        const [u, w] = uvs ? [uvs[v * 2]!, uvs[v * 2 + 1]!] : Math.abs(ny) > 0.7 ? [x, z] : Math.abs(nx) > Math.abs(nz) ? [z, y] : [x, y];
        cache.set(key, (id = this.#vertex(x, y, z, nx, ny, nz, u, w)));
      }
      return id;
    };
    for (let i = 0; i < indices.length; i += 3) {
      if (normals[i * 3] === 0 && normals[i * 3 + 1] === 0 && normals[i * 3 + 2] === 0) continue;
      this.#triangle(corner(i), corner(i + 1), corner(i + 2));
    }
    return this;
  }
}

/** Runs a builder function and returns the finished data. */
export function buildModel(fn: (b: ModelBuilder) => void, opts: ModelBuilderOptions = {}): ModelData {
  const b = new ModelBuilder(opts);
  fn(b);
  return b.finish();
}

function parseColor(hex: string): [number, number, number] {
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex);
  if (!m) throw new Error(`Colours are written "#rrggbb", got "${hex}"`);
  const s = m[1]!.length === 3 ? [...m[1]!].map((c) => c + c).join('') : m[1]!;
  return [parseInt(s.slice(0, 2), 16), parseInt(s.slice(2, 4), 16), parseInt(s.slice(4, 6), 16)];
}

function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function dot(a: Vec3, b: Vec3): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
}

function dist(a: Vec3, b: Vec3): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
}

function normalize(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

/** Normal of a possibly non-planar polygon; null when it has no area. */
function newell(p: readonly Vec3[]): Vec3 | null {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i < p.length; i++) {
    const a = p[i]!, b = p[(i + 1) % p.length]!;
    x += (a[1] - b[1]) * (a[2] + b[2]);
    y += (a[2] - b[2]) * (a[0] + b[0]);
    z += (a[0] - b[0]) * (a[1] + b[1]);
  }
  const l = Math.hypot(x, y, z);
  return l < 1e-10 ? null : [x / l, y / l, z / l];
}

function rotate(m: Mat, d: Vec3): Vec3 {
  const o = point(m, 0, 0, 0), p = point(m, d[0], d[1], d[2]);
  return normalize([p[0] - o[0], p[1] - o[1], p[2] - o[2]]);
}

function yawOf(m: Mat): number {
  // Where -Z of the frame points, seen from above.
  return Math.atan2(m[6]!, m[8]!);
}

function moveCollider(c: ColliderShape, m: Mat): ColliderShape {
  if (c.shape === 'hull') return { shape: 'hull', points: movePoints(c.points, m) };
  if (c.shape === 'mesh') return { shape: 'mesh', positions: movePoints(c.positions, m), indices: c.indices };
  const { rotation, scale } = decompose(m);
  const s = scale.map(Math.abs) as [number, number, number];
  const center = point(m, ...c.center);
  if (c.shape === 'sphere') return { shape: 'sphere', center, radius: c.radius * Math.max(...s) };
  const own = 'rotation' in c && c.rotation ? decompose(multiply(compose([0, 0, 0], rotation, [1, 1, 1]), compose([0, 0, 0], c.rotation, [1, 1, 1]))).rotation : rotation;
  if (c.shape === 'cylinder') return { shape: 'cylinder', center, radius: c.radius * Math.max(s[0], s[2]), halfHeight: c.halfHeight * s[1], rotation: own };
  return { shape: 'box', center, halfExtents: [c.halfExtents[0] * s[0], c.halfExtents[1] * s[1], c.halfExtents[2] * s[2]], rotation: own };
}

function movePoints(p: Float32Array, m: Mat): Float32Array {
  const out = new Float32Array(p.length);
  for (let i = 0; i < p.length; i += 3) out.set(point(m, p[i]!, p[i + 1]!, p[i + 2]!), i);
  return out;
}
