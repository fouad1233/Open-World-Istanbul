/** Lettering and cloth on the glass: what the kit has no part for. */
import type { ModelBuilderApi, Vec2 } from '@contracts';
import { ink, lettering, letteringWidth, skin, type Panels } from '@kit/vehicle/index.ts';

/** Text across the windscreen or the rear window at height share `f`; every letter follows the curve of the glass. */
export function glassText(b: ModelBuilderApi, p: Panels, where: 'screen' | 'backlight', text: string, f: number, height: number, material: string): void {
  if (!b.detail) return;
  const { glass } = p.car, gap = height * 0.26, facing = where === 'screen' ? -1 : 1;
  let at = -letteringWidth(text, height) / 2;
  ink(b, material).ao(1);
  for (const letter of text) {
    const w = letteringWidth(letter === ' ' ? 'I' : letter, height);
    if (letter !== ' ') {
      const x = facing * (at + w / 2), side = x < 0 ? -1 : 1;
      const [u, v] = glass[where](Math.abs(x), f), q = glass.at(u, v), e = 0.01;
      const [r, s] = [glass.at(u + e, v), glass.at(u, v + e)];
      // Normal from the two edges of a small piece of glass.
      const [a, c] = [[r[0] - q[0], r[1] - q[1], r[2] - q[2]], [s[0] - q[0], s[1] - q[1], s[2] - q[2]]] as const;
      let n = [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]] as [number, number, number];
      const l = Math.hypot(...n) * (n[1] < 0 ? -1 : 1);
      n = [(n[0] / l) * side, n[1] / l, n[2] / l];
      b.at({ x: q[0] * side + n[0] * 0.006, y: q[1] + n[1] * 0.006, z: q[2] + n[2] * 0.006, ry: Math.atan2(-n[0], -n[2]) }, (d) => {
        d.at({ rx: Math.asin(n[1]), y: 0 }, (k) => k.at({ y: -height / 2 }, (m) => lettering(m, letter, height, { align: 'centre', weight: 0.14 })));
      });
    }
    at += w + gap;
  }
}

/** Coloured band along the upper edge of the windscreen. */
export function sunStrip(b: ModelBuilderApi, p: Panels, from: number, material: string): void {
  if (b.lod === 2) return;
  const g = p.car.glass, top = g.vEdge * 0.965, band: Vec2[] = [[0, g.vEdge * from], [p.screenU - 0.012, g.vEdge * from], [p.screenU - 0.03, top], [0, top]];
  b.mirrorX((c) => skin(ink(c, material).ao(1), g, band, { offset: 0.003, step: 0.16 }));
}

/** Pleated curtain behind a pane. The pleats need a fine grid sideways only, a coarse one keeps the height cheap. */
export function curtain(b: ModelBuilderApi, p: Panels, pane: readonly Vec2[], tint: string): void {
  if (!b.detail) return;
  const { glass } = p.car;
  const pleated: Parameters<typeof skin>[1] = {
    range: glass.range, creases: glass.creases, lines: () => ({ u: glass.lines(0.032).u, v: glass.lines(0.25).v }),
    at: (u, v) => {
      const [x, y, z] = glass.at(u, v);
      return [x - 0.035 + 0.014 * Math.sin(u * 62), y, z];
    },
  };
  skin(b.mat('fabric', tint).ao(0.9), pleated, pane);
}
