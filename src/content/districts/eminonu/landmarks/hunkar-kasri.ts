import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { chimney, facade, moulding, Parts, rectOutline } from '@kit/ottoman/index.ts';

const W = 34, D = 13.6, LOW = 5.2, TOP = 11.2, GATE = -7;

/**
 * Sultan's pavilion of the New Mosque, Hünkâr Kasrı (1663): striped upper rooms on a stone base, with an arched street through it; the royal family rested here before prayer.
 * Origin: middle of the plot; −Z = sea side (north-west). Plan from the map, heights estimated from photographs.
 */
export default {
  build(b) {
    const parts = new Parts();
    b.mat('limestone');
    for (const [x, w] of [[(-W / 2 + GATE - 2.6) / 2, GATE - 2.6 + W / 2], [(W / 2 + GATE + 2.6) / 2, W / 2 - GATE - 2.6]] as const) {
      b.mat('limestone').box(w, LOW + 1.5, D, { x, y: -1.5, skip: 'b' }).collideBox(w, LOW, D, { x });
      if (b.detail) for (const z of [-D / 2, D / 2]) for (let i = 0; i < Math.floor(w / 4.4); i++) b.at({ x: x - w / 2 + 2.6 + i * 4.3, z, ry: z < 0 ? 0 : Math.PI }, () => void b.mat('limestone-pale').arch(2, 3.2, 0.3, { z: -0.08, shape: 'pointed', pier: 0.3, top: 0.3 }).mat('wood-dark').box(2, 3, 0.05, { z: -0.02 }));
    }
    b.mat('limestone').arch(4.2, 4.6, D, { x: GATE, shape: 'pointed', pier: 0.5, top: LOW - 4.6 });
    for (const [k, length, off] of [[0, W, D / 2], [1, D, W / 2], [2, W, D / 2], [3, D, W / 2]] as const) {
      const a = k * Math.PI / 2;
      parts.at(b, { x: -off * Math.sin(a), y: LOW, z: -off * Math.cos(a), ry: a }, () => facade(b, {
        length, h: TOP - LOW, thickness: 0.7, stone: 'brick-byzantine', collide: false,
        rows: [{ kind: 'grille', w: 1.2, h: 1.9, y: 1, count: Math.round(length / 2.6) }, { kind: 'lattice', w: 1, h: 1.2, y: 3.9, count: Math.round(length / 2.6) }],
      }, parts));
    }
    b.mat('limestone');
    moulding(b, rectOutline(W, D), LOW - 0.15, 0.6);
    roof(b);
    parts.flush(b);
    b.light([GATE, 4, 0], { color: '#ffd9a0', intensity: 160, range: 14, when: 'night' });
  },
} satisfies LandmarkBuilder;

/** Wide timber eaves, lead hipped roof, two chimneys. */
function roof(b: ModelBuilderApi): void {
  b.mat('wood-painted', '#8c7a5e').box(W + 2.6, 0.18, D + 2.6, { y: TOP - 0.05 });
  b.mat('lead').at(0, TOP + 0.12, 0, () => b.roof('hip', W, D, 3.4, { overhang: 1.3 }));
  if (b.lod < 2) for (const x of [-9, 8]) b.at(x, TOP + 1.6, 2, () => chimney(b, { h: 2.6, r: 0.4 }));
}
