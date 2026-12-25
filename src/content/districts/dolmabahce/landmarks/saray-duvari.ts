import type { LandmarkBuilder, ModelBuilderApi, Vec3 } from '@contracts';
import { withParts, type Parts } from '@kit/ottoman/index.ts';
import { reliefPanel, urn } from '@kit/palace/index.ts';
import { WALL_LINES } from './parts/wall-line.ts';

/** The high garden wall along Dolmabahçe Street, on both sides of the Sultan's Gate. Origin: middle of the gate, x east, z south, nothing turned. */
const H = 5.2, T = 0.8, PLASTER = '#e3cda0', STONE = '#e9e2d2';

/** One field between two piers; its top is level, so the wall climbs in steps. */
function field(b: ModelBuilderApi, parts: Parts, p: Vec3, q: Vec3, panel: () => void): void {
  const l = Math.hypot(q[0] - p[0], q[2] - p[2]), low = Math.min(p[1], q[1]), top = Math.max(p[1], q[1]) + H, h = top - low + 1.5;
  parts.at(b, { x: (p[0] + q[0]) / 2, y: low - 1.5, z: (p[2] + q[2]) / 2, ry: Math.atan2(p[2] - q[2], q[0] - p[0]) }, () => {
    b.collideBox(l, h, T);
    b.mat('plaster', PLASTER).box(l, h, T, { skip: 'b' });
    b.mat('limestone-pale', STONE).box(l, 0.32, T + 0.5, { y: h - 0.32 });
    if (b.lod === 2) return;
    b.box(l, 0.16, T + 0.2, { y: h - 0.75 }).box(l, 2.4, T + 0.16, { skip: 'b' });
    parts.at(b, { x: 0, y: h - H + 1.5, z: -T / 2 - 0.08 }, panel);
    parts.at(b, { x: 0, y: h - H + 1.5, z: T / 2 + 0.08, ry: Math.PI }, panel);
  });
}

export default {
  build(b) {
    withParts(b, undefined, (parts) => {
      for (const line of WALL_LINES) line.forEach((p, i) => {
        const q = line[i + 1];
        if (q) field(b, parts, p, q, () => { if (b.detail) parts.add('wall-panel', { x: 0, z: 0 }, () => reliefPanel(b, { w: 2.6, h: 2.1, stone: { mat: 'limestone-pale', tint: STONE } })); });
        const top = Math.max(p[1], line[i - 1]?.[1] ?? -9, q?.[1] ?? -9) + H;
        b.mat('limestone-pale', STONE).box(1.15, top + (b.lod === 2 ? 1.9 : 0.55) - p[1] + 1.5, 1.15, { x: p[0], y: p[1] - 1.5, z: p[2], skip: 'b' });
        if (b.lod < 2) b.box(1.5, 0.22, 1.5, { x: p[0], y: top + 0.55, z: p[2] });
        if (i % 2 === 0 && b.lod < 2) parts.add('wall-urn', { x: p[0], y: top + 0.77, z: p[2] }, () => urn(b, { h: 1.3 }));
      });
    });
  },
} satisfies LandmarkBuilder;
