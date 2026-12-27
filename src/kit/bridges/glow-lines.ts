import { thread } from './thread.ts';
import type { ModelBuilderApi, Vec3 } from '@contracts';

interface Line { path: readonly Vec3[]; color: string; radius: number; along: readonly number[]; up: readonly number[] }

/** Radius of a strip of light-emitting diodes. */
const STRIP = 0.05;

/**
 * Collects the light strips of a bridge and draws them as one movable part (one draw call) called `glow`. They shine in their own
 * colour at night; `lightShow` (light-show.ts) makes the colours run. Texture coordinates carry the place on the bridge:
 * u = metres along the bridge, v = metres above the deck.
 */
export class GlowLines {
  readonly #lines: Line[] = [];

  /** Strip along `path`; `along` and `up` give the place of every point on the bridge. */
  add(path: readonly Vec3[], color: string, radius: number, along: readonly number[], up: readonly number[]): void {
    this.#lines.push({ path, color, radius, along, up });
  }

  /** Draws everything collected so far as the node `name`. */
  flush(b: ModelBuilderApi, name = 'glow'): void {
    if (this.#lines.length === 0) return;
    b.node(name, [0, 0, 0], () => {
      for (const l of this.#lines) {
        b.mat('glass-lit', l.color);
        // From afar the still colours are lines of the `landmarks` module.
        if (b.lod > 0) thread(b, l.path, STRIP);
        else prism(b, l);
      }
    });
    this.#lines.length = 0;
  }
}

/** Three-sided bar: the cheapest line that is seen from everywhere. Its normals point away from the axis, so that a shader can make it thicker. */
function prism(b: ModelBuilderApi, { path, radius, along, up }: Line): void {
  const positions: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [];
  path.forEach((p, i) => {
    const a = path[Math.max(0, i - 1)]!, c = path[Math.min(path.length - 1, i + 1)]!;
    const d = unit([c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    const u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u);
    for (let k = 0; k <= 3; k++) {
      const w = (k * Math.PI * 2) / 3, n = u.map((q, j) => q * Math.cos(w) + v[j]! * Math.sin(w));
      normals.push(...n);
      positions.push(...p.map((q, j) => q + n[j]! * radius));
      uvs.push(along[i]!, up[i]!);
    }
    if (i === 0) return;
    for (let k = 0; k < 3; k++) {
      const q = i * 4 + k;
      indices.push(q - 4, q - 3, q + 1, q - 4, q + 1, q);
    }
  });
  b.mesh(positions, indices, { uvs, normals });
}

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function unit(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
