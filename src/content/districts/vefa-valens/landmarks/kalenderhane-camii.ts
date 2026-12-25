import type { LandmarkBuilder } from '@contracts';
import { leadDome, minaret } from '@kit/ottoman/index.ts';

/** Kalenderhane Mosque, a Byzantine church of about 1200: cross in a square, walls banded in brick and stone, a ribbed dome on a windowed drum, one short minaret. -Z is the narthex to the west. */
export default {
  build(b) {
    const banded = (w: number, d: number, h: number, y = 0): void => {
      b.mat('brick-byzantine').box(w, h, d, { y });
      if (b.lod < 2) for (let k = 0.8; k < h - 0.4; k += 1.5) b.mat('limestone', '#d8cbb0').box(w + 0.08, 0.45, d + 0.08, { y: y + k });
    };
    banded(20, 22, 8);
    b.collideBox(20, 8, 22);
    // Arms of the cross stand higher under their lead roofs.
    banded(8.4, 24, 4, 8);
    banded(22, 8.4, 4, 8);
    b.mat('lead').roof('gable', 8.8, 24.4, 2, { y: 12 }).roof('gable', 8.8, 22.4, 2, { y: 12, ry: Math.PI / 2 });
    b.cylinder(4.6, 4.4, { y: 12, segments: 16 });
    b.mat('brick-byzantine').cylinder(4.45, 3.4, { y: 13, segments: 16 });
    if (b.detail) b.ring(16, 4.45, (c) => c.mat('glass-dark').box(0.7, 2, 0.1, { y: 13.6 }));
    b.at(0, 16.4, 0, () => leadDome(b, { r: 4.7, rise: 3, ribs: 16 }));
    // Narthex in front, apse behind, windows as dark arches.
    b.at({ z: -13.4 }, () => { banded(20, 4.6, 5.6); b.mat('lead').roof('hip', 20.6, 5.2, 1.2, { y: 5.6 }); b.mat('wood-dark').box(2.2, 3.4, 0.16, { z: -2.36 }); b.collideBox(20, 5.6, 4.6); });
    b.mat('brick-byzantine').cylinder(3.6, 8, { z: 11.4, segments: 10 });
    b.at(0, 8, 11.4, () => leadDome(b, { r: 3.7, rise: 1.8 }));
    for (const x of [-10.06, 10.06]) for (const z of [-7, 0, 7]) b.mat('glass-dark').box(0.12, 2.4, 1.3, { x, y: 3, z });
    b.at(11.2, 0, -13, () => minaret(b, { height: 24, radius: 0.85, balconies: 1 }));
    b.anchor('photo.1', [-12, 0, -30], -Math.PI * 0.85).anchor('sit.1', [-6, 0.45, -17], 0);
  },
} satisfies LandmarkBuilder;
