import type { MeshWriter } from './buffers.ts';
import { drape, type Sink } from './drape.ts';
import { mitres, simplify } from './line.ts';
import { MARK, type Mark } from './mark-kinds.ts';
import { LIFT, PAINT_LIFT, type Plan } from './plan.ts';
import { fill, quad, type Region, split } from './region.ts';

/** Triangles of a bridge deck that paint can lie on: nine numbers each. */
export interface DeckTop { triangles: Float32Array; lift: number }

export interface Style {
  kind: Mark;
  /** Half of the painted width; the geometry is a little wider so the shader can smooth the edge. */
  half: number;
  /** 0..1, free for the kind: strength, half length / 25 m. */
  amount?: number;
  seed?: number;
  /** Metres that the geometry reaches to the right of the line; otherwise just past the paint. */
  right?: number;
  /** Height of the raised surface it lies on. */
  raised?: number;
}

/** Texture frame: u along (dx, dz) from the origin, v to the right of it. */
interface Frame { x: number; z: number; dx: number; dz: number; u: number }

/** Writes flat things that lie on the ground: paint, stains, covers. Everything is cut to fit the surface below. */
export class MarkWriter implements Sink {
  readonly #out: MeshWriter;
  readonly #plan: Plan;
  readonly #seen = new Map<number, number>();
  readonly #normal = [0, 1, 0];
  #frame: Frame = { x: 0, z: 0, dx: 1, dz: 0, u: 0 };
  #style: Style = { kind: 0, half: 0 };
  #deck: { a: number; b: number; c: number; n: [number, number, number] } | null = null;

  constructor(out: MeshWriter, plan: Plan) {
    this.#out = out;
    this.#plan = plan;
  }

  bends(x0: number, z0: number, x1: number, z1: number): boolean {
    return this.#style.raised !== undefined && this.#plan.nearRamp(x0, z0, x1, z1);
  }

  vertex(x: number, z: number): number {
    const key = Math.round(x * 1024) * 0x200000 + Math.round(z * 1024), known = this.#seen.get(key);
    if (known !== undefined) return known;
    const { relief } = this.#plan, s = this.#style, f = this.#frame, n = this.#normal, d = this.#deck;
    let y: number;
    if (d) {
      y = d.a * x + d.b * z + d.c + PAINT_LIFT;
      [n[0], n[1], n[2]] = d.n;
    } else {
      relief.normal(x, z, n);
      y = relief.height(x, z) + LIFT + PAINT_LIFT + (s.raised ? this.#plan.raise(x, z, s.raised) : 0);
    }
    const px = x - f.x, pz = z - f.z;
    const id = this.#out.vertex(x, y, z, n[0], n[1], n[2], f.u + px * f.dx + pz * f.dz, pz * f.dx - px * f.dz, s.kind, Math.min(255, s.half * 50), (s.seed ?? 0) * 255, (s.amount ?? 1) * 255);
    this.#seen.set(key, id);
    return id;
  }

  triangle(a: number, b: number, c: number): void {
    this.#out.triangle(a, b, c);
  }

  /** A lamp 35 cm above the ground: four vertices in one point, the shader opens them towards the camera. */
  lamp(x: number, z: number, colour: number): void {
    const y = this.#plan.relief.height(x, z) + LIFT + 0.35;
    const [a, b, c, d] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => this.#out.vertex(x, y, z, 0, 1, 0, u, v, MARK.lamp, 0, colour * 255, 0));
    this.#out.triangle(a, b, c);
    this.#out.triangle(a, c, d);
  }

  /** Any area in the frame that starts at (x, z) and looks along (dx, dz). */
  area(region: Region, x: number, z: number, dx: number, dz: number, style: Style, deck?: DeckTop, u = 0): void {
    this.#frame = { x, z, dx, dz, u };
    this.#style = style;
    if (deck) this.#onDeck(region, deck);
    else {
      this.#seen.clear();
      drape(region, this.#plan.relief, this);
    }
  }

  /** Band along a line of x, z pairs. */
  strip(line: ArrayLike<number>, style: Style, deck?: DeckTop, offset = 0): void {
    const points = simplify(line, 0.015, false), n = points.length / 2, side = mitres(points, false), wide = style.half + Math.min(0.12, 0.03 + style.half * 0.5);
    let u = 0;
    for (let i = 0; i + 1 < n; i++) {
      const [ax, az, bx, bz, cx, cz] = [points[i * 2], points[i * 2 + 1], points[i * 2 + 2], points[i * 2 + 3], side[i * 2], side[i * 2 + 1]], [ex, ez] = [side[i * 2 + 2], side[i * 2 + 3]];
      const l = Math.hypot(bx - ax, bz - az);
      if (l < 0.01) continue;
      const dx = (bx - ax) / l, dz = (bz - az) / l, p = offset - wide, q = offset + (style.right ?? wide);
      this.area(quad(ax + cx * p, az + cz * p, bx + ex * p, bz + ez * p, bx + ex * q, bz + ez * q, ax + cx * q, az + cz * q), ax - dz * offset, az + dx * offset, dx, dz, style, deck, u);
      u += l;
    }
  }

  /** Rectangle around a point; `dx`, `dz` is the direction of its length. */
  rect(x: number, z: number, dx: number, dz: number, halfLength: number, style: Style, deck?: DeckTop): void {
    const l = halfLength + 0.04, w = style.half + 0.04, c = (u: number, v: number): [number, number] => [x + dx * u - dz * v, z + dz * u + dx * v];
    this.area(quad(...c(-l, -w), ...c(l, -w), ...c(l, w), ...c(-l, w)), x, z, dx, dz, style, deck);
  }

  #onDeck(region: Region, deck: DeckTop): void {
    const r = region[0], t = deck.triangles;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < r.length; i += 2) x0 = Math.min(x0, r[i]), x1 = Math.max(x1, r[i]), z0 = Math.min(z0, r[i + 1]), z1 = Math.max(z1, r[i + 1]);
    for (let k = 0; k < t.length; k += 9) {
      const ax = t[k], az = t[k + 2], bx = t[k + 3], bz = t[k + 5], cx = t[k + 6], cz = t[k + 8];
      if (Math.min(ax, bx, cx) > x1 || Math.max(ax, bx, cx) < x0 || Math.min(az, bz, cz) > z1 || Math.max(az, bz, cz) < z0) continue;
      let part = region;
      // The inside of an upward triangle is on the left of its edges on a north-up map.
      for (const [px, pz, qx, qz] of [[ax, az, bx, bz], [bx, bz, cx, cz], [cx, cz, ax, az]]) {
        const nx = -(qz - pz), nz = qx - px;
        if (part.length) part = split(part, nx, nz, nx * px + nz * pz)[0];
      }
      if (!part.length) continue;
      const det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az), hb = t[k + 4] - t[k + 1], hc = t[k + 7] - t[k + 1];
      const a = (hb * (cz - az) - hc * (bz - az)) / det, b = (hc * (bx - ax) - hb * (cx - ax)) / det, l = 1 / Math.hypot(a, 1, b);
      this.#deck = { a, b, c: t[k + 1] - a * ax - b * az + deck.lift, n: [-a * l, l, -b * l] };
      this.#seen.clear();
      fill(part, (x, z) => this.vertex(x, z), (p, q, s) => this.triangle(p, q, s));
    }
    this.#deck = null;
  }
}
