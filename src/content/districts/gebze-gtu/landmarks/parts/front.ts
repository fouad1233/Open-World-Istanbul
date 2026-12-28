/** Drawing on a wall as a person in front of it sees it. */
import type { ModelBuilderApi, Vec3 } from '@contracts';

/** Material and colour: `['plaster', '#ece7da']`. */
export type Skin = readonly [mat: string, tint?: string];
/** From, to. */
export type Span = readonly [number, number];

/**
 * A stretch of wall. `u` runs from left to right as seen from outside, `y` up, `d` out of the wall; metres.
 * The builder stands in the middle of the whole wall with -Z looking out.
 */
export class Front {
  readonly b: ModelBuilderApi;
  /** Width and height of this stretch. */
  readonly w: number;
  readonly h: number;
  /** Floor levels from the ground up; the last one is the roof. */
  readonly levels: readonly number[];
  readonly #whole: number;
  readonly #from: number;

  constructor(b: ModelBuilderApi, w: number, h: number, levels: readonly number[], whole = w, from = 0) {
    [this.b, this.w, this.h, this.levels, this.#whole, this.#from] = [b, w, h, levels, whole, from];
  }

  /** The stretch between two marks as a wall of its own. */
  part(u0: number, u1: number): Front {
    return new Front(this.b, u1 - u0, this.h, this.levels, this.#whole, this.#from + u0);
  }

  at(u: number, y: number, d: number): Vec3 {
    return [this.#whole / 2 - this.#from - u, y, -d];
  }

  skin([mat, tint]: Skin): this {
    this.b.mat(mat, tint);
    return this;
  }

  /** Flat piece that looks out. */
  rect(u0: number, y0: number, u1: number, y1: number, d = 0): this {
    if (u1 - u0 > 1e-3 && y1 - y0 > 1e-3) this.b.quad(this.at(u0, y0, d), this.at(u1, y0, d), this.at(u1, y1, d), this.at(u0, y1, d));
    return this;
  }

  /** Block between two depths: front, sides, top and bottom. `ends: false` leaves out top and bottom. */
  block(u0: number, y0: number, u1: number, y1: number, d: number, from = 0, ends = true): this {
    const { b } = this, p = (u: number, y: number, k: number): Vec3 => this.at(u, y, k);
    this.rect(u0, y0, u1, y1, d);
    b.quad(p(u0, y0, from), p(u0, y0, d), p(u0, y1, d), p(u0, y1, from));
    b.quad(p(u1, y0, d), p(u1, y0, from), p(u1, y1, from), p(u1, y1, d));
    if (!ends) return this;
    b.quad(p(u0, y1, d), p(u1, y1, d), p(u1, y1, from), p(u0, y1, from));
    b.quad(p(u0, y0, from), p(u1, y0, from), p(u1, y0, d), p(u0, y0, d));
    return this;
  }

  /** The four inner faces of a hole, `depth` deep. */
  reveal(u0: number, y0: number, u1: number, y1: number, depth: number, d = 0): this {
    const { b } = this, p = (u: number, y: number, k: number): Vec3 => this.at(u, y, k), e = d - depth;
    b.ao(0.78);
    b.quad(p(u0, y0, d), p(u0, y0, e), p(u0, y1, e), p(u0, y1, d));
    b.quad(p(u1, y0, e), p(u1, y0, d), p(u1, y1, d), p(u1, y1, e));
    b.quad(p(u0, y0, d), p(u1, y0, d), p(u1, y0, e), p(u0, y0, e));
    b.quad(p(u0, y1, e), p(u1, y1, e), p(u1, y1, d), p(u0, y1, d));
    b.ao(1);
    return this;
  }

  /** Raised frame of width `t` around a rectangle, outside of it. */
  frame(u0: number, y0: number, u1: number, y1: number, t: number, d: number, from = 0): this {
    this.block(u0 - t, y1, u1 + t, y1 + t, d, from).block(u0 - t, y0 - t, u1 + t, y0, d, from);
    return this.block(u0 - t, y0, u0, y1, d, from, false).block(u1, y0, u1 + t, y1, d, from, false);
  }

  /** Wall with holes at every crossing of `cols` and `rows`; both in rising order. From LOD 1 on it is one closed sheet. */
  sheet(y0: number, y1: number, cols: readonly Span[], rows: readonly Span[], depth: number): this {
    if (this.b.lod > 0 || !cols.length || !rows.length) return this.rect(0, y0, this.w, y1);
    let low = y0;
    for (const [r0, r1] of rows) {
      this.rect(0, low, this.w, r0);
      let left = 0;
      for (const [c0, c1] of cols) {
        this.rect(left, r0, c0, r1);
        left = c1;
      }
      this.rect(left, r0, this.w, r1);
      low = r1;
    }
    this.rect(0, low, this.w, y1);
    for (const [r0, r1] of rows) for (const [c0, c1] of cols) this.reveal(c0, r0, c1, r1, depth);
    return this;
  }

  /** Runs `fn` with the builder standing on the wall at `u`, `y`, looking out: ready parts of the kits. */
  stand(u: number, y: number, fn: (b: ModelBuilderApi) => void, d = 0): this {
    const [x, , z] = this.at(u, y, d);
    this.b.at(x, y, z, fn);
    return this;
  }
}

/** `n` equal spans of width `w` with their middles at even distances between `from` and `to`. */
export function evenly(from: number, to: number, n: number, w: number): Span[] {
  const step = (to - from) / n;
  return Array.from({ length: n }, (_, i) => [from + step * (i + 0.5) - w / 2, from + step * (i + 0.5) + w / 2] as const);
}
