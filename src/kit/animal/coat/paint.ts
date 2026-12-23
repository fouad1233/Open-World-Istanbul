import { meshOf } from '../bake.ts';
import { COAT_SIZE } from '../shape/weave.ts';
import { COATS, SPECIES } from '../species.ts';
import { BIRD_COATS } from './birds.ts';
import type { Coat, Paint, Spot } from './brush.ts';
import { CATS } from './cats.ts';
import { DOGS, OTHERS } from './dogs.ts';

const PAINTERS: Record<string, Coat> = { ...CATS, ...DOGS, ...OTHERS, ...BIRD_COATS };

/** Paints one coat: RGB in sRGB, A = roughness. Every pixel is painted at its place on the body. */
export function paintCoat(layer: number, out: Uint8Array, offset = 0): void {
  const { kind, id } = COATS[layer]!, paint = PAINTERS[id], sp = SPECIES[kind];
  if (!paint) throw new Error(`Nobody can paint the coat "${id}"`);
  const mesh = meshOf(sp.family, sp.row, 0), done = new Set<string>(), rgb: Paint = [0, 0, 0], sum = [0, 0, 0], spot: Spot = { part: 'body', x: 0, y: 0, z: 0, along: 0, around: 0 };
  let count = 0;
  const free = new Uint8Array(COAT_SIZE * COAT_SIZE).fill(1);
  for (const p of mesh.patches) {
    const [rx, ry, rw, rh] = p.rect, key = p.rect.join();
    // Mirrored parts share their picture.
    if (done.has(key)) continue;
    done.add(key);
    spot.part = p.part;
    for (let y = 0; y < rh; y++) {
      const v = Math.min(Math.max((y - 1) / (rh - 3), 0), 1) * p.rows, r = Math.min(Math.floor(v), p.rows - 1), fv = v - r;
      for (let x = 0; x < rw; x++) {
        const u = Math.min(Math.max((x - 1) / (rw - 3), 0), 1) * p.cols, c = Math.min(Math.floor(u), p.cols - 1), fu = u - c;
        const a = (p.first + r * (p.cols + 1) + c) * 3, b = a + 3, d = a + (p.cols + 1) * 3, e = d + 3, q = mesh.positions;
        const at = (k: number): number => (q[a + k]! * (1 - fu) + q[b + k]! * fu) * (1 - fv) + (q[d + k]! * (1 - fu) + q[e + k]! * fu) * fv;
        spot.x = at(0);
        spot.y = at(1);
        spot.z = at(2);
        spot.along = v / p.rows;
        spot.around = u / p.cols;
        const rough = paint(spot, rgb), i = (ry + y) * COAT_SIZE + rx + x, o = offset + i * 4;
        for (let k = 0; k < 3; k++) {
          out[o + k] = Math.min(255, Math.max(0, rgb[k]!));
          sum[k]! += out[o + k]!;
        }
        out[o + 3] = Math.round(rough * 255);
        free[i] = 0;
        count++;
      }
    }
  }
  // Empty corners get the average colour, so small mip levels stay clean.
  for (let i = 0; i < free.length; i++) if (free[i]) out.set([sum[0]! / count, sum[1]! / count, sum[2]! / count, 235], offset + i * 4);
}

/** All coats (or only some, the others stay black) as one stack of pictures. */
export function paintCoats(layers: readonly number[] = COATS.map((_, i) => i)): { data: Uint8Array; size: number } {
  const bytes = COAT_SIZE * COAT_SIZE * 4, data = new Uint8Array(bytes * COATS.length);
  for (const l of layers) paintCoat(l, data, l * bytes);
  return { data, size: COAT_SIZE };
}
