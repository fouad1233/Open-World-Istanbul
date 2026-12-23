import type { Vec3 } from '@contracts';

export type PartId =
  | 'body' | 'jaw' | 'ear' | 'tag' | 'eye.l' | 'eye.r' | 'tail' | 'leg.fl' | 'leg.fr' | 'leg.hl' | 'leg.hr'
  | 'wing' | 'folded' | 'leg' | 'foot';

/** Pixels of the 256 x 256 coat picture. */
export type Rect = readonly [x: number, y: number, w: number, h: number];
export const COAT_SIZE = 256;

/** A rectangular net of vertices; the painter walks over it to know where on the animal a pixel lies. */
export interface Patch { part: PartId; rect: Rect; first: number; rows: number; cols: number }

/** One vertex: at most two bones, `w` belongs to the second. `head` = share that follows the look direction. */
export interface Knot { p: Vec3; b0: number; b1?: number; w?: number; ao?: number; head?: number; /** Radius of the eyeball: closing the eye pulls the vertex in by this much. */ eye?: number; /** Bends the normal this way. */ hint?: Vec3 }

export interface AnimalMesh {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  /** b0, b1, weight of b1, ambient light. */
  skin: Float32Array;
  head: Float32Array;
  eye: Float32Array;
  indices: Uint16Array;
  patches: Patch[];
}

/** Collects nets and welds their normals. Same calls = same topology, whatever the shape: all species of a family share one index list. */
export class Weave {
  readonly #p: number[] = [];
  readonly #uv: number[] = [];
  readonly #skin: number[] = [];
  readonly #head: number[] = [];
  readonly #eye: number[] = [];
  readonly #index: number[] = [];
  readonly #hints = new Map<number, Vec3>();
  readonly #patches: Patch[] = [];

  /** `rows` x `cols` quads need one more vertex each way. Rows run along the part, columns around it, clockwise seen against the row direction. */
  net(part: PartId, rect: Rect, rows: number, cols: number, knot: (along: number, around: number, row: number, col: number) => Knot, flip = false): void {
    const first = this.#p.length / 3;
    this.#patches.push({ part, rect, first, rows, cols });
    for (let r = 0; r <= rows; r++) {
      for (let c = 0; c <= cols; c++) {
        const k = knot(r / rows, c / cols, r, c);
        const i = this.#p.length / 3;
        this.#p.push(...k.p);
        const inset = 1.5;
        this.#uv.push((rect[0] + inset + (rect[2] - 2 * inset) * (c / cols)) / COAT_SIZE, (rect[1] + inset + (rect[3] - 2 * inset) * (r / rows)) / COAT_SIZE);
        this.#skin.push(k.b0, k.b1 ?? k.b0, k.w ?? 0, k.ao ?? 1);
        this.#head.push(k.head ?? 0);
        this.#eye.push(k.eye ?? 0);
        if (k.hint) this.#hints.set(i, k.hint);
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const a = first + r * (cols + 1) + c, b = a + 1, d = a + cols + 1, e = d + 1;
        if (flip) this.#index.push(a, d, b, b, d, e);
        else this.#index.push(a, b, d, b, e, d);
      }
    }
  }

  finish(): AnimalMesh {
    const p = this.#p, count = p.length / 3;
    // Vertices of one net at one place (seams, tips) share their normal.
    const weld = new Map<string, number>(), root = new Int32Array(count);
    for (const patch of this.#patches) {
      weld.clear();
      const end = patch.first + (patch.rows + 1) * (patch.cols + 1);
      for (let i = patch.first; i < end; i++) {
        const key = `${Math.round(p[i * 3]! * 1e5)},${Math.round(p[i * 3 + 1]! * 1e5)},${Math.round(p[i * 3 + 2]! * 1e5)}`;
        const found = weld.get(key);
        root[i] = found ?? i;
        if (found === undefined) weld.set(key, i);
      }
    }
    const sum = new Float64Array(count * 3);
    const ix = this.#index;
    for (let t = 0; t < ix.length; t += 3) {
      const [a, b, c] = [ix[t]! * 3, ix[t + 1]! * 3, ix[t + 2]! * 3];
      const ux = p[b]! - p[a]!, uy = p[b + 1]! - p[a + 1]!, uz = p[b + 2]! - p[a + 2]!, vx = p[c]! - p[a]!, vy = p[c + 1]! - p[a + 1]!, vz = p[c + 2]! - p[a + 2]!;
      const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx];
      for (const i of [ix[t]!, ix[t + 1]!, ix[t + 2]!]) for (let k = 0; k < 3; k++) sum[root[i]! * 3 + k]! += n[k]!;
    }
    const normals = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const r = root[i]! * 3;
      let x = sum[r]!, y = sum[r + 1]!, z = sum[r + 2]!;
      const l = Math.hypot(x, y, z) || 1;
      x /= l;
      y /= l;
      z /= l;
      const h = this.#hints.get(i);
      if (h) {
        x += h[0];
        y += h[1];
        z += h[2];
        const m = Math.hypot(x, y, z) || 1;
        x /= m;
        y /= m;
        z /= m;
      }
      normals[i * 3] = x;
      normals[i * 3 + 1] = l < 1e-14 ? 1 : y;
      normals[i * 3 + 2] = z;
    }
    return {
      positions: Float32Array.from(p), normals, uvs: Float32Array.from(this.#uv), skin: Float32Array.from(this.#skin),
      head: Float32Array.from(this.#head), eye: Float32Array.from(this.#eye), indices: Uint16Array.from(ix), patches: this.#patches,
    };
  }
}
