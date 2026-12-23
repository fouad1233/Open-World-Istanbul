import type { ModelBuilderApi } from '@contracts';

/** City flower bed: clipped green border, earth, rows of blossoms. Closed bodies only, so it may be seen from all sides. */
export function flowerBed(b: ModelBuilderApi, w: number, d: number, colors: readonly string[]): void {
  b.mat('hedge', '#5f7f45').box(w, 0.26, d, { skip: 'b' });
  if (b.lod === 2) return;
  b.mat('dirt', '#5d4a36').box(w - 0.3, 0.06, d - 0.3, { y: 0.25, skip: 'b' });
  if (b.lod) return void b.mat('hedge', colors[0]!).box(w - 0.6, 0.12, d - 0.5, { y: 0.28, skip: 'b' });
  const rows = Math.max(2, Math.floor((d - 0.3) / 0.27)), cols = Math.floor((w - 0.4) / 0.27);
  for (const [k, color] of colors.entries()) {
    const places = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (Math.floor((c / cols) * colors.length + r * 0.5) % colors.length === k) {
      places.push({ x: ((c + 0.5) / cols - 0.5) * (w - 0.4) + (b.random() - 0.5) * 0.1, y: 0.3 + b.random() * 0.06, z: ((r + 0.5) / rows - 0.5) * (d - 0.3) + (b.random() - 0.5) * 0.1, ry: b.random() * 6, s: 0.8 + b.random() * 0.5 });
    }
    b.instances(places, (f) => f.mat('hedge', '#6d9450').cone(0.13, 0.2, { segments: 4 }).mat('fabric', color).sphere(0.085, { y: 0.1, segments: 5 }));
  }
}
