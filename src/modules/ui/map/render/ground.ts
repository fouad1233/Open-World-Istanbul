import type { FarData } from '@contracts';
import { GROUND } from '../../../../kit/world/tables.ts';
import { TILE_PX, type Rect } from '../projection.ts';
import { COVER_OF, COVERS, PALETTES, type Cover, type Theme } from './palette.ts';

/** Ground class -> number in `COVERS`, 255 = plain city ground. */
const COVER = Uint8Array.from(GROUND, (g) => {
  const cover = COVER_OF[g.id];
  return cover ? COVERS.indexOf(cover) : 255;
});
const WATER = COVERS.indexOf('water');

export interface Raster { cell: number; width: number; height: number; x: number; z: number; data: Uint8Array }
type Rgb = readonly [number, number, number];
export const rgb = (hex: string): Rgb => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as unknown as Rgb;

/** Square grid of numbers over a tile with a margin, read back with bilinear interpolation. */
class Field {
  readonly n: number;
  readonly data: Float32Array;
  readonly #x: number;
  readonly #z: number;
  readonly step: number;

  constructor(box: Rect, step: number, margin: number) {
    this.step = step;
    this.#x = box.x0 - margin * step;
    this.#z = box.z0 - margin * step;
    this.n = Math.ceil((box.x1 - box.x0) / step) + margin * 2 + 1;
    this.data = new Float32Array(this.n * this.n);
  }

  fill(read: (x: number, z: number) => number): this {
    const { n, data, step } = this;
    for (let j = 0, i = 0; j < n; j++) for (let k = 0; k < n; k++, i++) data[i] = read(this.#x + (k + 0.5) * step, this.#z + (j + 0.5) * step);
    return this;
  }

  /** 1 2 1 in both directions. */
  blur(times: number): this {
    const { n, data } = this, line = new Float32Array(n);
    for (let t = 0; t < times; t++) for (const [along, across] of [[1, n], [n, 1]] as const) {
      for (let j = 0; j < n; j++) {
        const o = j * across;
        for (let k = 0; k < n; k++) line[k] = data[o + k * along];
        for (let k = 0; k < n; k++) data[o + k * along] = (line[k ? k - 1 : 0] + 2 * line[k] + line[k < n - 1 ? k + 1 : k]) / 4;
      }
    }
    return this;
  }

  /** Values of one row of pixels. */
  row(box: Rect, py: number, mpp: number, out: Float32Array): void {
    const { n, data, step } = this;
    const v = (box.z0 + (py + 0.5) * mpp - this.#z) / step - 0.5, j = Math.floor(v), fv = v - j, a = j * n, b = a + n, du = mpp / step;
    let u = (box.x0 + 0.5 * mpp - this.#x) / step - 0.5;
    for (let px = 0; px < out.length; px++, u += du) {
      const k = u | 0, f = u - k, top = data[a + k] + (data[a + k + 1] - data[a + k]) * f, low = data[b + k] + (data[b + k + 1] - data[b + k]) * f;
      out[px] = top + (low - top) * fv;
    }
  }
}

const at = (r: Raster, x: number, z: number): number =>
  r.data[Math.min(r.height - 1, Math.max(0, ((z - r.z) / r.cell) | 0)) * r.width + Math.min(r.width - 1, Math.max(0, ((x - r.x) / r.cell) | 0))];

/** Past the edge of the world the rasters are only repeated, which would draw stripes. */
const beyond = (g: Raster, x: number, z: number): boolean => x < g.x || z < g.z || x >= g.x + g.width * g.cell || z >= g.z + g.height * g.cell;

/** Light from the north-west, about -1..1. */
function relief(far: FarData, x: number, z: number, d: number): number {
  const h = far.heights;
  if (beyond(far.ground, x, z)) return 0;
  const y = (px: number, pz: number): number => h.data[Math.min(h.height - 1, Math.max(0, Math.round((pz - h.z) / h.cell))) * h.width + Math.min(h.width - 1, Math.max(0, Math.round((px - h.x) / h.cell)))];
  const slope = (y(x + d, z) - y(x - d, z) + y(x, z + d) - y(x, z - d)) / (2 * d);
  return -slope / (0.12 + Math.abs(slope));
}

/**
 * Colours of land and water for one tile. Rasters are read as soft fields and cut at one half, which turns their
 * square cells into smooth outlines at every scale. `fine` = the 1 m raster of a loaded tile.
 */
export function paintGround(pixels: Uint8ClampedArray, box: Rect, mpp: number, far: FarData, fine: Raster | null, theme: Theme): void {
  const palette = PALETTES[theme], source: Raster = fine ?? far.ground;
  const step = Math.max(source.cell, source.cell * Math.floor(mpp / source.cell));
  const found = new Set<number>();
  const classes = new Field(box, step, 2).fill((x, z) => {
    let c = COVER[at(source, x, z)];
    // The sea goes on, land turns plain.
    if (c !== WATER && beyond(far.ground, x, z)) c = 255;
    found.add(c);
    return c;
  });
  // The widths of all outlines: soft over one pixel.
  const sharp = Math.max(1.2, (1.7 * step) / mpp);
  const layers = COVERS.flatMap((cover, i) => {
    if (!found.has(i)) return [];
    const field = new Field(box, step, 2);
    for (let k = 0; k < field.data.length; k++) field.data[k] = classes.data[k] === i ? 1 : 0;
    return [{ i, field: field.blur(fine ? 2 : 1), color: cover === 'water' ? null : rgb(palette.covers[cover as Exclude<Cover, 'water'>]) }];
  });
  const wideStep = Math.max(16, Math.ceil(mpp * 7)), wide = found.has(WATER) ? new Field(box, wideStep, 4).fill((x, z) => (COVER[at(far.ground, x, z)] === WATER ? 1 : 0)).blur(4) : null;
  const hillStep = Math.max(32, mpp * 2), hills = new Field(box, hillStep, 2).fill((x, z) => relief(far, x, z, hillStep)).blur(1);

  const land = rgb(palette.land), shore = rgb(palette.shore), shallow = rgb(palette.shallow), deep = rgb(palette.deep);
  const value = new Float32Array(TILE_PX), light = new Float32Array(TILE_PX), offshore = new Float32Array(TILE_PX);
  const color = new Float32Array(TILE_PX * 3), wet = new Float32Array(TILE_PX);
  for (let py = 0, o = 0; py < TILE_PX; py++) {
    for (let px = 0; px < TILE_PX; px++) color.set(land, px * 3);
    wet.fill(0);
    hills.row(box, py, mpp, light);
    for (const { i, field, color: c } of layers) {
      field.row(box, py, mpp, value);
      if (i === WATER) wide!.row(box, py, mpp, offshore);
      for (let px = 0, k = 0; px < TILE_PX; px++, k += 3) {
        const t = Math.min(1, Math.max(0, (value[px] - 0.5) * sharp + 0.5));
        if (t === 0) continue;
        if (c) {
          for (let e = 0; e < 3; e++) color[k + e] += (c[e] - color[k + e]) * t;
          continue;
        }
        wet[px] = t;
        const out = Math.min(1, Math.max(0, (offshore[px] - 0.5) * 2)), a = Math.min(1, out * 2.2), b = Math.max(0, out * 1.6 - 0.6);
        for (let e = 0; e < 3; e++) {
          const near = shore[e] + (shallow[e] - shore[e]) * a, w = near + (deep[e] - near) * b;
          color[k + e] += (w - color[k + e]) * t;
        }
      }
    }
    for (let px = 0, k = 0; px < TILE_PX; px++, k += 3, o += 4) {
      const l = 1 + light[px] * palette.relief * 0.24 * (1 - wet[px]);
      pixels[o] = color[k] * l;
      pixels[o + 1] = color[k + 1] * l;
      pixels[o + 2] = color[k + 2] * l;
      pixels[o + 3] = 255;
    }
  }
}
