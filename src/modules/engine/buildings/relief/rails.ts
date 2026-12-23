import type { RailArrays } from '@contracts/ext/buildings.ts';
import { Numbers, type Frame } from '../shell/soup.ts';

/** Pattern the shader draws on a quad. The number travels in the alpha of the colour. */
export const RAIL = { bars: 1, belly: 2, glass: 3, glazing: 4, grille: 5 } as const;
export type RailKind = keyof typeof RAIL;

/** Railings, window bars and glazed balconies: one quad each. */
export class RailSoup {
  readonly #pos = new Numbers(new Float32Array(2400));
  readonly #nor = new Numbers(new Float32Array(2400));
  readonly #uv = new Numbers(new Float32Array(1600));
  readonly #col = new Numbers(new Uint8Array(3200));
  readonly #idx = new Numbers(new Uint32Array(1200));

  /** Upright quad from (u0, d0) to (u1, d1) in the frame of a wall, `v0` to `v1` high. */
  panel(f: Frame, u0: number, d0: number, u1: number, d1: number, v0: number, v1: number, kind: RailKind, color: number): void {
    const ax = f.x + f.tx * u0 + f.nx * d0, az = f.z + f.tz * u0 + f.nz * d0, bx = f.x + f.tx * u1 + f.nx * d1, bz = f.z + f.tz * u1 + f.nz * d1, l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l;
    const base = this.#pos.size / 3, h = v1 - v0;
    for (const [x, y, z, u, v] of [[ax, v0, az, 0, 0], [bx, v0, bz, l, 0], [bx, v1, bz, l, h], [ax, v1, az, 0, h]] as const) {
      put(this.#pos, [x, f.y + y, z]);
      put(this.#nor, [nx, 0, nz]);
      put(this.#uv, [u, v]);
      put(this.#col, [color >> 16, (color >> 8) & 255, color & 255, RAIL[kind]]);
    }
    put(this.#idx, [base, base + 1, base + 2, base, base + 2, base + 3]);
  }

  done(): RailArrays | null {
    return this.#idx.size ? { positions: this.#pos.take(), normals: this.#nor.take(), uvs: this.#uv.take(), colors: this.#col.take(), indices: this.#idx.take() } : null;
  }
}

function put(to: Numbers<Float32Array> | Numbers<Uint8Array> | Numbers<Uint32Array>, values: readonly number[]): void {
  const at = to.room(values.length);
  to.data.set(values, at);
}
