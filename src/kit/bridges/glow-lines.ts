import type { ModelBuilderApi, Vec3 } from '@contracts';

interface Line { path: readonly Vec3[]; color: string; radius: number; along: readonly number[]; up: readonly number[]; flat?: Vec3 }

/**
 * Collects the light strips of a bridge and draws them as one movable part (one draw call) called `glow`. They shine in their own
 * colour at night; `lightShow` (light-show.ts) makes the colours run. Texture coordinates carry the place on the bridge:
 * u = metres along the bridge, v = metres above the deck.
 */
export class GlowLines {
  readonly #lines: Line[] = [];

  /** Strip along `path`; `along` and `up` give the place of every point on the bridge. `flat` is the direction in which it stays broad at LOD 2. */
  add(path: readonly Vec3[], color: string, radius: number, along: readonly number[], up: readonly number[], flat?: Vec3): void {
    this.#lines.push({ path, color, radius, along, up, flat });
  }

  /** Draws everything collected so far as the node `name`. */
  flush(b: ModelBuilderApi, name = 'glow'): void {
    if (this.#lines.length === 0) return;
    b.node(name, [0, 0, 0], () => {
      for (const l of this.#lines) {
        b.mat('glass-lit', l.color);
        if (b.lod === 2 && l.flat) band(b, l, l.flat);
        else prism(b, l);
      }
    });
    this.#lines.length = 0;
  }
}

/** Three-sided bar: the cheapest line that is seen from everywhere. */
function prism(b: ModelBuilderApi, { path, radius, along, up }: Line): void {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  path.forEach((p, i) => {
    const a = path[Math.max(0, i - 1)]!, c = path[Math.min(path.length - 1, i + 1)]!;
    const d = unit([c[0] - a[0], c[1] - a[1], c[2] - a[2]]);
    const u = unit(cross(d, Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), v = cross(d, u);
    for (let k = 0; k <= 3; k++) {
      const w = (k * Math.PI * 2) / 3, cu = Math.cos(w) * radius, cv = Math.sin(w) * radius;
      positions.push(p[0] + u[0] * cu + v[0] * cv, p[1] + u[1] * cu + v[1] * cv, p[2] + u[2] * cu + v[2] * cv);
      uvs.push(along[i]!, up[i]!);
    }
    if (i === 0) return;
    for (let k = 0; k < 3; k++) {
      const q = i * 4 + k;
      indices.push(q - 4, q - 3, q + 1, q - 4, q + 1, q);
    }
  });
  b.mesh(positions, indices, { uvs });
}

/** Flat strip seen from both sides. */
function band(b: ModelBuilderApi, { path, radius, along, up }: Line, flat: Vec3): void {
  const positions = path.flatMap((p) => [-1, 1].flatMap((k) => p.map((v, i) => v + k * radius * flat[i]!)));
  const uvs = path.flatMap((_, i) => [along[i]!, up[i]!, along[i]!, up[i]!]), indices: number[] = [];
  for (let q = 0; q + 3 < path.length * 2; q += 2) indices.push(q, q + 1, q + 3, q, q + 3, q + 2, q + 1, q, q + 2, q + 1, q + 2, q + 3);
  b.mesh(positions, indices, { uvs, smooth: false });
}

const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function unit(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}
