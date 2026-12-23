/** Paints one bay of a facade as relief: height above the wall plus what each spot is made of. */
export const LAYER_SIZE = 256;
/** Range of the height channel in metres; 0 = wall face. */
export const HEIGHT_MIN = -0.42, HEIGHT_SPAN = 0.6;

export type Stuff = 'wall' | 'trim' | 'joinery' | 'glass';
export type HeadShape = 'rect' | 'round' | 'segment' | 'pointed';

export interface Dab {
  /** Metres in front of the wall (negative = behind it). */
  h?: number;
  /** Added to what is there instead of replacing it. */
  add?: number;
  of?: Stuff;
  /** Brightness, 1 = the plain colour. */
  shade?: number;
  head?: HeadShape;
}

const N = LAYER_SIZE;

export class FacadePainter {
  readonly w: number;
  readonly hh: number;
  readonly height = new Float32Array(N * N);
  readonly trim = new Float32Array(N * N);
  readonly joinery = new Float32Array(N * N);
  readonly glass = new Float32Array(N * N);
  readonly shade = new Float32Array(N * N).fill(1);

  /** `w` x `h` metres; x runs from -w / 2 to w / 2, y from the floor upwards. */
  constructor(w: number, h: number) {
    this.w = w;
    this.hh = h;
  }

  /** Rectangle, or a rectangle whose head is an arch that fits under `y1`. */
  rect(x0: number, y0: number, x1: number, y1: number, dab: Dab): this {
    const sx = N / this.w, sy = N / this.hh, px = Math.max(this.w, this.hh) / N, cx = (x0 + x1) / 2, r = (x1 - x0) / 2, head = dab.head ?? 'rect';
    const i0 = Math.max(0, Math.floor((x0 + this.w / 2) * sx) - 1), i1 = Math.min(N - 1, Math.ceil((x1 + this.w / 2) * sx) + 1);
    const j0 = Math.max(0, Math.floor(y0 * sy) - 1), j1 = Math.min(N - 1, Math.ceil(y1 * sy) + 1);
    for (let j = j0; j <= j1; j++) {
      const y = (j + 0.5) / sy;
      for (let i = i0; i <= i1; i++) {
        const x = (i + 0.5) / sx - this.w / 2;
        let d = Math.max(x0 - x, x - x1, y0 - y, y - y1);
        if (head !== 'rect') d = Math.max(d, headDistance(head, x - cx, y, r, y1));
        const k = Math.min(1, Math.max(0, 0.5 - d / px));
        if (k > 0) this.#dab(j * N + i, k, dab);
      }
    }
    return this;
  }

  disc(cx: number, cy: number, r: number, dab: Dab): this {
    const sx = N / this.w, sy = N / this.hh, px = this.w / N;
    for (let j = Math.max(0, Math.floor((cy - r) * sy) - 1); j <= Math.min(N - 1, (cy + r) * sy + 1); j++) for (let i = Math.max(0, Math.floor((cx - r + this.w / 2) * sx) - 1); i <= Math.min(N - 1, (cx + r + this.w / 2) * sx + 1); i++) {
      const k = Math.min(1, Math.max(0, 0.5 - (Math.hypot((i + 0.5) / sx - this.w / 2 - cx, (j + 0.5) / sy - cy) - r) / px));
      if (k > 0) this.#dab(j * N + i, k, dab);
    }
    return this;
  }

  #dab(p: number, k: number, { h, add, of, shade }: Dab): void {
    if (h !== undefined) this.height[p] += (h - this.height[p]) * k;
    if (add !== undefined) this.height[p] += add * k;
    if (of) {
      this.trim[p] += ((of === 'trim' ? 1 : 0) - this.trim[p]) * k;
      this.joinery[p] += ((of === 'joinery' ? 1 : 0) - this.joinery[p]) * k;
      this.glass[p] += ((of === 'glass' ? 1 : 0) - this.glass[p]) * k;
    }
    if (shade !== undefined) this.shade[p] += (shade - this.shade[p]) * k;
  }

  /**
   * Two RGBA pictures: trim, joinery, glass, brightness / normal x, normal y, occlusion, height. Row 0 is the floor.
   */
  finish(paint: Uint8Array, relief: Uint8Array, at: number): void {
    const { height: h } = this, near = blurred(h, 3), wide = blurred(h, 11), sx = N / this.w, sy = N / this.hh;
    const byte = (v: number): number => Math.min(255, Math.max(0, Math.round(v * 255)));
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const p = j * N + i, o = at + p * 4;
      const l = h[j * N + Math.max(0, i - 1)], r = h[j * N + Math.min(N - 1, i + 1)], d = h[Math.max(0, j - 1) * N + i], u = h[Math.min(N - 1, j + 1) * N + i];
      const nx = soft(((l - r) * sx) / 2), ny = soft(((d - u) * sy) / 2);
      let ao = 1 - Math.min(0.5, Math.max(0, near[p] - h[p]) * 5) - Math.min(0.35, Math.max(0, wide[p] - h[p]) * 2.6);
      // What stands out keeps the sky off the wall below it.
      for (const [dy, k] of [[3, 0.22], [7, 0.16], [13, 0.1]] as const) ao -= Math.min(k, Math.max(0, h[Math.min(N - 1, j + dy) * N + i] - h[p]) * k * 7);
      paint[o] = byte(this.trim[p]);
      paint[o + 1] = byte(this.joinery[p]);
      paint[o + 2] = byte(this.glass[p]);
      paint[o + 3] = byte(this.shade[p] / 1.25);
      relief[o] = byte(nx * 0.5 + 0.5);
      relief[o + 1] = byte(ny * 0.5 + 0.5);
      relief[o + 2] = byte(Math.max(0.12, ao));
      relief[o + 3] = byte((h[p] - HEIGHT_MIN) / HEIGHT_SPAN);
    }
  }
}

const soft = (slope: number): number => (slope * 0.55) / Math.sqrt(1 + slope * slope);

/** Distance outside the arch in the upper part of an opening; `r` = half width, `top` = crown. */
function headDistance(head: HeadShape, x: number, y: number, r: number, top: number): number {
  if (head === 'round') return y > top - r ? Math.hypot(x, y - top + r) - r : -1;
  if (head === 'segment') {
    const rise = r * 0.36, big = (r * r + rise * rise) / (2 * rise);
    return y > top - rise ? Math.hypot(x, y - top + big) - big : -1;
  }
  // Two arcs around points beyond the middle.
  const c = r * 0.45, big = r + c, spring = top - Math.sqrt(big * big - c * c);
  return y > spring ? Math.hypot(Math.abs(x) + c, y - spring) - big : -1;
}

function blurred(src: Float32Array, r: number): Float32Array {
  const pass = (from: Float32Array, stepA: number, stepB: number): Float32Array => {
    const out = new Float32Array(N * N), k = 1 / (2 * r + 1);
    for (let b = 0; b < N; b++) {
      let sum = 0;
      const at = (a: number): number => from[b * stepB + Math.min(N - 1, Math.max(0, a)) * stepA];
      for (let a = -r; a <= r; a++) sum += at(a);
      for (let a = 0; a < N; a++) {
        out[b * stepB + a * stepA] = sum * k;
        sum += at(a + r + 1) - at(a - r);
      }
    }
    return out;
  };
  return pass(pass(src, 1, N), N, 1);
}
