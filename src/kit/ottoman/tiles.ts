import type { ModelBuilderApi } from '@contracts';

/** Panel of blue and red iznik tiles in a border of turquoise and white; face on z = 0, looking to -Z, foot on y = 0. */
export function iznikPanel(b: ModelBuilderApi, w: number, h: number, at: { x?: number; y?: number; z?: number; ry?: number } = {}): void {
  if (b.lod === 2) return;
  b.at(at, () => {
    const e = Math.min(0.16, h * 0.14, w * 0.14);
    if (b.detail) {
      b.mat('tile-white', '#2f7f8c').box(w, h, 0.03, { skip: 'kb' });
      b.mat('tile-white', '#e9efee').quad([w / 2 - e * 0.35, e * 0.35, -0.02], [-w / 2 + e * 0.35, e * 0.35, -0.02], [-w / 2 + e * 0.35, h - e * 0.35, -0.02], [w / 2 - e * 0.35, h - e * 0.35, -0.02]);
    }
    b.mat('iznik').quad([w / 2 - e, e, -0.03], [-w / 2 + e, e, -0.03], [-w / 2 + e, h - e, -0.03], [w / 2 - e, h - e, -0.03]);
  });
}
