import type { ModelBuilderApi, Vec3 } from '@contracts';

export interface GlassRoofSpec {
  /** Across. */
  w?: number;
  /** Along z. */
  l?: number;
  /** Height of the middle above the edges. */
  rise?: number;
  kind?: 'barrel' | 'ridge' | 'shed';
  /** Colour of the light inside at night; `none` for a roof over an open space. */
  glow?: string;
}

/** Glass roof over a mall street or an atrium, edges at y = 0: steel ribs, glazing bars, glazed ends. */
export function glassRoof(b: ModelBuilderApi, o: GlassRoofSpec = {}): void {
  const { w = 16, l = 40, kind = 'barrel', rise = kind === 'barrel' ? w * 0.32 : w * 0.25, glow = '#ffe0ac' } = o;
  const steps = kind === 'barrel' ? [12, 8, 4][b.lod]! : 2, half = w / 2;
  const curve = Array.from({ length: steps + 1 }, (_, i): readonly [number, number] => {
    const x = -half + (w * i) / steps;
    if (kind === 'barrel') return [x, rise * (1 - (x / half) ** 2)];
    return [x, kind === 'ridge' ? rise * (1 - Math.abs(x) / half) : (rise * i) / steps];
  });
  b.mat(b.lod === 0 ? 'glass' : 'glass-lit', b.lod === 0 ? '#a9c6cc' : glow);
  for (let i = 0; i < steps; i++) {
    const [p, q] = [curve[i]!, curve[i + 1]!];
    b.quad([p[0], p[1], l / 2], [q[0], q[1], l / 2], [q[0], q[1], -l / 2], [p[0], p[1], -l / 2]);
  }
  for (const [z, back] of [[-l / 2, false], [l / 2, true]] as const) {
    const end = curve.map(([x, y]): Vec3 => [x, y, z]);
    b.polygon(back ? [...end].reverse() : end);
  }
  if (b.lod === 2) return;
  const bays = Math.max(2, Math.round(l / (b.detail ? 4 : 8)));
  b.mat('metal-painted', '#e4e7e7');
  for (let k = 0; k <= bays; k++) b.tube(curve.map(([x, y]): Vec3 => [x, y + 0.03, -l / 2 + (l * k) / bays]), 0.12, { segments: 5 });
  b.box(0.35, 0.4, l, { x: -half, y: -0.2 }).box(0.35, 0.4, l, { x: half, y: -0.2 });
  if (!b.detail) return;
  const bars = kind === 'barrel' ? curve.slice(1, -1) : [-0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75].map((t): readonly [number, number] => [t * half, kind === 'ridge' ? rise * (1 - Math.abs(t)) : (rise * (t + 1)) / 2]);
  for (const [x, y] of bars) b.box(0.07, 0.1, l, { x, y });
  b.mat('lamp', glow);
  for (let k = 0; k < bays; k++) b.box(w - 0.1, 0.05, 0.12, { y: 0.05, z: -l / 2 + (l * (k + 0.5)) / bays });
}

/** Flat star-shaped glass dome over a round or square court. */
export function glassDome(b: ModelBuilderApi, o: { r?: number; rise?: number; glow?: string } = {}): void {
  const { r = 9, rise = r * 0.45, glow = '#ffe0ac' } = o;
  b.mat('metal-painted', '#e4e7e7').cylinder(r + 0.3, 0.6, { segments: 32, caps: false });
  b.mat(b.lod === 0 ? 'glass' : 'glass-lit', b.lod === 0 ? '#a9c6cc' : glow).at(0, 0.5, 0, () => b.dome(r, { rise, segments: 32 }));
  if (b.lod === 2) return;
  const n = b.detail ? 16 : 8, rings = b.detail ? 5 : 3;
  const at = (i: number, k: number): Vec3 => {
    const a = (i / n) * Math.PI * 2, t = (k / rings) * (Math.PI / 2);
    return [Math.cos(a) * r * Math.cos(t), 0.55 + rise * Math.sin(t), Math.sin(a) * r * Math.cos(t)];
  };
  b.mat('metal-painted', '#e4e7e7');
  for (let i = 0; i < n; i++) b.tube(Array.from({ length: rings + 1 }, (_, k) => at(i, k)), 0.07, { segments: 4 });
  for (let k = 1; k < rings; k++) b.tube(Array.from({ length: n }, (_, i) => at(i, k)), 0.05, { segments: 4, closed: true });
}
