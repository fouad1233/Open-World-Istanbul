import type { LandmarkBuilder, ModelBuilderApi, OpeningSpec } from '@contracts';
import { alem, leadDome } from '@kit/ottoman/index.ts';

/** A foundry hall of brick and stone, front face at −d/2, with `domes` lead domes in a row, each with its smoke lantern. */
function hall(b: ModelBuilderApi, w: number, d: number, h: number, domes: number): void {
  const bay = w / domes;
  const sides = [[0, -d / 2, 0, w], [w / 2, 0, -Math.PI / 2, d], [0, d / 2, Math.PI, w], [-w / 2, 0, Math.PI / 2, d]] as const;
  for (const [x, z, ry, len] of sides) b.at(x, 0, z, () => b.at({ ry }, () => {
    if (b.lod === 2) { b.mat('brick', '#a9705a').quad([len / 2, 0, 0], [-len / 2, 0, 0], [-len / 2, h, 0], [len / 2, h, 0]); return; }
    const n = Math.max(2, Math.round(len / 5)), step = len / n, open: OpeningSpec[] = [];
    for (let i = 0; i < n; i++) for (const [y, oh] of [[1.2, 2.6], [5.4, 2.4]] as const) {
      open.push({ x: (i + 0.5) * step, y, w: 1.4, h: oh, shape: 'pointed', window: { panes: [2, 3], frame: 'iron-black', trim: 'limestone-pale', surround: 0.25 } });
    }
    b.mat('brick', '#a9705a').wall(len, h, 0.7, open);
    for (const y of [0, 3.9, 4.8, h - 0.5]) b.mat('limestone', '#cbbb9c').box(len + 0.1, y === 0 ? 0.9 : 0.35, 0.16, { y, z: -0.06 });
  }));
  b.collideBox(w, h, d);
  b.mat('lead').box(w - 0.6, 0.3, d - 0.6, { y: h - 0.05 });
  b.mat('limestone', '#cbbb9c').box(w + 0.6, 0.35, d + 0.6, { y: h - 0.4 });
  for (let i = 0; i < domes; i++) {
    const x = -w / 2 + bay * (i + 0.5), r = Math.min(bay, d) * 0.49;
    b.at(x, h + 0.2, 0, () => {
      b.mat('brick', '#a9705a').cylinder(r * 1.05, 2.4, { segments: 8 });
      b.at(0, 2.4, 0, () => leadDome(b, { r, rise: r * 0.8 }));
      b.at(0, 2.4 + r * 0.76, 0, () => {
        b.mat('limestone', '#cbbb9c').cylinder(0.9, 1.8, { segments: 8 });
        b.mat('lead').cone(1.15, 1.1, { y: 1.8, segments: 8 });
        b.at(0, 2.8, 0, () => alem(b, 0.8));
      });
    });
  }
}

/**
 * Tophane-i Amire: the hall with five domes and the smaller single-domed hall east of it.
 * Origin: middle of the five-dome hall, its long side with the door looks to −Z (south, to the street and the sea).
 */
export default {
  build(b) {
    hall(b, 48, 24, 9.5, 5);
    b.at(-41, 0, 8, () => hall(b, 19, 18, 9, 1));
    b.mat('wood-painted', '#46301f').box(3, 4.2, 0.3, { z: -12.05 });
    b.light([0, 1, -18], { color: '#ffd9a0', intensity: 380, range: 28, when: 'night', direction: [0, 0.6, 0.8], angle: 0.8 });
    b.anchor('door.main', [0, 0, -14], 0).anchor('photo.1', [0, 0, -30], Math.PI);
  },
} satisfies LandmarkBuilder;
