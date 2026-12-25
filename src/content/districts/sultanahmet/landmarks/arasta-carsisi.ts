import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { Parts } from '@kit/ottoman/index.ts';
import { row } from './parts/row.ts';

/**
 * Arasta Bazaar, 1617: two rows of small shops along one lane below the mosque; their rent paid for its upkeep. Origin: middle of the lane,
 * which runs along x (to the north-east); −Z looks up to the mosque. A shop is 4.4 m wide (estimate from the length and number of shops).
 */
const BAY = 4.4, H = 3.7, DEEP = 5, LANE = 3.3;
const NAMES = ['ÇİNİ KÖŞESİ', 'LALE HALI', 'MAVİ KANDİL', 'KİLİMCİ RÜYA', 'SEDEF KUTU', 'BAKIR CEZVE', 'NAR ÇİÇEĞİ', 'TESPİHÇİ', 'PAMUK ŞAL', 'TURKUAZ', 'KEÇE DÜKKÂNI', 'LÜLETAŞI'];
const CARPETS = ['#8e2f2b', '#2f4a6b', '#a8632f', '#5c2438', '#c0a15a', '#35584a'];

/** Coloured plates on the back wall, lamps under the arch or carpets on a rail, by variant. */
function goods(b: ModelBuilderApi, kind: number): void {
  if (kind === 0) {
    for (let y = 0; y < 3; y++) row(b, 5, 0.52, (i) => b.mat('iznik', ['#ffffff', '#cfe6ee', '#f0d9c8'][(i + y) % 3]).at({ y: 1.15 + y * 0.52, z: 0.86, rx: -Math.PI / 2 }, () => b.cylinder(0.2, 0.03, { segments: 12 })));
    b.mat('wood-dark').box(2.7, 0.8, 0.6, { z: 0.55 });
    row(b, 6, 0.42, (i) => b.mat('iznik', i % 2 ? '#6fb0c8' : '#ffffff').lathe([[0.05, 0], [0.12, 0.08], [0.15, 0.13]], { y: 0.8, z: 0.5, segments: 9, caps: false }));
  } else if (kind === 1) {
    row(b, 4, 0.72, (i) => b.mat(i % 2 ? 'kilim' : 'carpet', CARPETS[i]).box(0.66, 2, 0.04, { y: 0.5, z: 0.8 }));
    b.repeat(4, [0, 0.16, 0], (_, i) => b.mat('carpet', CARPETS[(i + 2) % 6]).box(1.4 - i * 0.05, 0.15, 0.75, { x: -0.5, z: 0.4 }));
    for (const x of [0.75, 1.05]) b.mat('kilim', CARPETS[x > 1 ? 4 : 1]).cylinder(0.12, 1.5, { x, z: 0.45, segments: 8 });
  } else {
    row(b, 5, 0.5, (i) => b.mat('stained-glass', ['#d8483a', '#3f8fc0', '#e8b93c', '#4c9d6a', '#b0569b'][i]).at({ y: 1.75 + (i % 2) * 0.35, z: 0.3 }, () => b.sphere(0.15, { segments: 9 }).mat('brass').cylinder(0.012, 0.6, { y: 0.14, segments: 3 })));
    b.mat('wood-dark').box(2.6, 0.85, 0.5, { z: 0.6 }).box(2.6, 0.05, 0.3, { y: 1.35, z: 0.75 });
    row(b, 7, 0.34, (i) => b.mat(i % 3 ? 'brass' : 'copper-green', i % 3 ? '#b8743c' : undefined).lathe([[0.09, 0], [0.12, 0.1], [0.05, 0.22], [0.07, 0.28]], { y: i % 2 ? 0.85 : 1.4, z: i % 2 ? 0.55 : 0.75, segments: 8, caps: false }));
  }
}

/** One shop; its front is z = 0 and looks to −Z. */
function shop(b: ModelBuilderApi, kind: number): void {
  const stone = ['#d8cdb6', '#cfc3ab', '#ddd4c0'][kind]!;
  if (b.lod) { b.mat('limestone', stone).box(BAY, H, DEEP, { z: DEEP / 2, skip: 'btk' }).mat('window').box(3, 2.5, 0.06, { z: -0.02, skip: 'kb' }); return; }
  b.mat('limestone', stone).wall(BAY, H, 0.45, [{ x: BAY / 2, y: 0, w: 3.1, h: 2.9, shape: 'segmental' }], { glass: 'none', frame: 'none', reveal: 0.45 });
  b.mat('brick-pink').box(BAY, 0.12, 0.06, { y: 3.12, z: -0.02 }).box(0.62, 0.1, 0.05, { x: BAY / 2 - 0.31, y: 1.2, z: -0.02 }).box(0.62, 0.1, 0.05, { x: -BAY / 2 + 0.31, y: 1.2, z: -0.02 }).box(0.62, 0.1, 0.05, { x: BAY / 2 - 0.31, y: 2.3, z: -0.02 }).box(0.62, 0.1, 0.05, { x: -BAY / 2 + 0.31, y: 2.3, z: -0.02 });
  // The shop behind the arch: lit back wall, side walls, floor and ceiling.
  b.mat('glass-lit', '#e7c894').box(3.3, 3, 0.05, { z: 1.05, skip: 'k' }).mat('plaster', '#d9c9ab').box(0.08, 3, 1, { x: 1.6, z: 0.6 }).box(0.08, 3, 1, { x: -1.6, z: 0.6 }).mat('wood-deck').box(3.3, 0.06, 1.1, { z: 0.55 }).mat('wood-dark').box(3.3, 0.06, 1.1, { y: 2.9, z: 0.55 });
  goods(b, kind);
  b.mat('wood-painted', ['#2f5a52', '#6b3a2a', '#31486b'][kind]).box(0.12, 2.5, 0.12, { x: 1.48, z: 0.1 }).box(0.12, 2.5, 0.12, { x: -1.48, z: 0.1 }).box(3, 0.32, 0.12, { y: 2.42, z: 0.1 });
  b.mat('canvas-awning', ['#9c3b34', '#d9cba8', '#35605a'][kind]).quad([-1.7, 2.62, -1.25], [1.7, 2.62, -1.25], [1.7, 3.05, -0.02], [-1.7, 3.05, -0.02]).quad([1.7, 2.6, -1.25], [-1.7, 2.6, -1.25], [-1.7, 3.03, -0.02], [1.7, 3.03, -0.02]);
  b.mat('canvas-awning', ['#f0e4cc', '#8b3a34', '#e8dcc0'][kind]).box(3.4, 0.2, 0.02, { y: 2.42, z: -1.25 });
}

export default {
  build(b) {
    const parts = new Parts();
    b.mat('plaza-stone').box(93, 0.35, LANE * 2, { x: 0.2, y: -0.3, skip: 'b' });
    // Both rows turn their fronts to the lane; the upper one is longer.
    for (const [side, first, count] of [[-1, -46, 21], [1, -44, 19]] as const) {
      const length = count * BAY, mid = first + length / 2;
      parts.at(b, { x: mid, z: side * LANE, ry: side < 0 ? Math.PI : 0 }, () => {
        if (b.lod === 2) b.mat('limestone', '#d3c8b1').box(length, H, DEEP, { z: DEEP / 2, skip: 'b' });
        else {
          for (let i = 0; i < count; i++) { const kind = (i * 7 + (side > 0 ? 1 : 0)) % 3; parts.add(`shop${kind}`, { x: (i - (count - 1) / 2) * BAY, z: 0 }, (p) => shop(p, kind)); }
          b.mat('ashlar-rough', '#c4b8a0').box(length, H, DEEP - 1.1, { z: DEEP / 2 + 0.55, skip: 'bf' }).box(0.1, H, DEEP, { x: length / 2 - 0.05, z: DEEP / 2 }).box(0.1, H, DEEP, { x: -length / 2 + 0.05, z: DEEP / 2 });
        }
        b.mat('ashlar-rough', '#b8ac95').box(length, 1.4, DEEP, { y: -1.4, z: DEEP / 2, skip: 'tb' });
        b.mat('limestone-pale').box(length + 0.2, 0.18, DEEP + 0.3, { y: H, z: DEEP / 2 });
        b.mat('roof-tile-old').roof('gable', length, DEEP, 1.5, { y: H + 0.16, z: DEEP / 2, overhang: 0.35 });
        b.collideBox(length, H + 1, DEEP, { z: DEEP / 2 });
        b.repeat(5, [length / 5, 0, 0], () => b.mat('brick-old', '#a8705a').box(0.6, 1.5, 0.6, { x: -length / 2 + length / 10, y: H + 0.9, z: DEEP / 2 + 1 }));
        if (b.detail) for (let i = 0; i < 6; i++) b.sign(NAMES[side > 0 ? i + 6 : i]!, 2.5, 0.36, { x: (i * 3 + 1 - (count - 1) / 2) * BAY, y: 3.24, z: -0.06, background: ['#23413d', '#5b2a22', '#23344f'][i % 3], color: '#f0dfb4', glow: 0.5 });
      });
    }
    parts.flush(b, 3);
    if (b.detail) for (let i = 0; i < 8; i++) {
      // Strings of small lamps from roof to roof.
      const x = -40 + i * 11;
      b.mat('iron-black').cable([x, H - 0.1, -LANE], [x + 2, H - 0.1, LANE], 0.35, 0.012, 8).mat('lamp').repeat(5, [0.33, 0, 1.1], (_, k) => b.sphere(0.06, { x: x + 0.34, y: H - 0.2 - [0.2, 0.31, 0.35, 0.31, 0.2][k]!, z: -2.2, segments: 6 }));
    }
    for (let i = 0; i < 8; i++) b.light([-38 + i * 11, 3, 0], { color: '#ffcf8f', intensity: 90, range: 11, when: 'night' });
    b.anchor('photo.1', [-40, 0, 0], -Math.PI / 2).anchor('queue.1', [-8, 0, 1.4], Math.PI);
  },
} satisfies LandmarkBuilder;
