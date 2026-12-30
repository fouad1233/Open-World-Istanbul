/** Surfaces between two lines and concrete as it looks after thirty winters: used by the underpass and the bridges over the stream. */
import type { ModelBuilderApi, Vec3 } from '@contracts';
import { shade } from '@kit/plants/growth.ts';

/**
 * Surface between a line on the left and one on the right of the way, face up. Standing up, with the lower line on the left, it is a wall to the right of the way that looks at it.
 * Texture metres run on without a break: across the way in u, so the zigzag joints of pavers lie across it, and along it in v.
 */
export function ribbon(b: ModelBuilderApi, left: readonly Vec3[], right: readonly Vec3[]): void {
  const positions: number[] = [], uvs: number[] = [], indices: number[] = [];
  let s = 0;
  left.forEach((p, i) => {
    const q = right[i]!, a = left[Math.max(0, i - 1)]!;
    s += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]);
    positions.push(...p, ...q);
    uvs.push(0, s, Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), s);
    if (i) indices.push(i * 2 - 2, i * 2 - 1, i * 2 + 1, i * 2 - 2, i * 2 + 1, i * 2);
  });
  b.mesh(positions, indices, { uvs });
}

/** Triangles that nobody sees and everybody stands on. */
export class Ground {
  readonly #positions: number[] = [];
  readonly #indices: number[] = [];

  add(left: readonly Vec3[], right: readonly Vec3[]): this {
    const first = this.#positions.length / 3;
    left.forEach((p, i) => {
      this.#positions.push(...p, ...right[i]!);
      const q = first + i * 2;
      if (i) this.#indices.push(q - 2, q - 1, q + 1, q - 2, q + 1, q);
    });
    return this;
  }

  done(b: ModelBuilderApi): void {
    b.collide({ shape: 'mesh', positions: Float32Array.from(this.#positions), indices: Uint32Array.from(this.#indices) });
  }
}

/**
 * Upright face of cast concrete, `w` wide and `h` high, foot at y = 0, looks to -Z: panels of the formwork in slightly different greys, a joint between two lifts, and the
 * dark streaks that rain leaves. `wet` 0..1 = how many of them.
 */
export function castWall(b: ModelBuilderApi, w: number, h: number, o: { tint?: string; panel?: number; wet?: number; ties?: boolean } = {}): void {
  const { tint = '#a29e93', panel = 2.5, wet = 0.5, ties = false } = o;
  if (!b.detail) return void b.mat('concrete', shade(tint, 1 - wet * 0.22)).quad([w / 2, 0, 0], [-w / 2, 0, 0], [-w / 2, h, 0], [w / 2, h, 0]);
  const n = Math.max(1, Math.round(w / panel)), lift = h > 2.2 ? Math.min(1.45, h * 0.45) : h;
  for (let i = 0; i < n; i++) {
    const x1 = w / 2 - (w * i) / n, x0 = x1 - w / n;
    for (const [y0, y1] of h > lift ? [[0, lift], [lift, h]] as const : [[0, h]] as const) b.mat('concrete', shade(tint, b.random(0.9, 1.06))).quad([x1, y0, 0], [x0, y0, 0], [x0, y1, 0], [x1, y1, 0]);
    b.mat('concrete-dark', '#5b5850');
    if (i) b.quad([x1 + 0.012, 0, -0.003], [x1 - 0.012, 0, -0.003], [x1 - 0.012, h, -0.003], [x1 + 0.012, h, -0.003]);
    if (h > lift) b.quad([x1, lift - 0.012, -0.003], [x0, lift - 0.012, -0.003], [x0, lift + 0.012, -0.003], [x1, lift + 0.012, -0.003]);
    if (ties) for (const [u, v] of [[0.22, 0.5], [0.78, 0.5], [0.22, 1.5], [0.78, 1.5]] as const) if (v * lift < h - 0.1) b.box(0.035, 0.035, 0.004, { x: x1 - (w / n) * u, y: v * lift, z: -0.003 });
  }
  for (let i = 0, count = Math.round(w * 2.6 * wet); i < count; i++) {
    const x = b.random(-w / 2 + 0.1, w / 2 - 0.1), t = b.random(0.05, 0.22), long = h * b.random(0.25, 0.95), y = h - 0.01;
    b.mat('concrete', shade(tint, b.random(0.5, 0.74))).quad([x + t / 2, y - long, -0.005], [x - t * 0.3, y - long * 0.94, -0.005], [x - t / 2, y, -0.005], [x + t / 2, y, -0.005]);
  }
}
