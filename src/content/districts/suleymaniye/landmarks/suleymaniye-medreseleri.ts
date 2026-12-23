import type { LandmarkBuilder, ModelBuilderApi } from '@contracts';
import { drum, inscription, leadDome, moulding, Parts, rectOutline } from '@kit/ottoman/index.ts';
import { beanShops } from './parts/bean-shops.ts';
import { cloister } from './parts/cloister.ts';

/** Invented names; the real cooks of this row are just as proud. */
const SIGNS = [
  ['FASULYECİ ŞABAN USTA', 'BAKIR TENCERE', 'HALİS FASULYE', 'TİRYAKİ ÇAYEVİ'], ['PİLAVCI NEVZAT', 'ÇÖMLEK SOFRASI', 'KUBBE ALTI LOKANTASI', 'ARMUT DİBİ KAHVESİ'],
  ['TURŞUCU HİKMET', 'DOKUZ DOYURAN', 'FASULYE KONAĞI', 'SAHAF ÂŞIK'], ['HATTAT KIRTASİYE', 'ÜÇ KEPÇE'],
] as const;

/**
 * South-western row of the complex along the old addicts' market (Tiryaki Çarşısı): primary school, first and second madrasa,
 * medical madrasa, with the bean restaurants in the vaults of the front. Origin: middle of the row; −Z looks across the street to the mosque.
 */
export default {
  build(b) {
    const parts = new Parts();
    b.mat('ashlar-rough', '#b9ad94').box(158, 2.4, 36, { x: 0.5, y: -2.4, z: 1, skip: 'tb' });
    parts.at(b, { x: 39.5, z: 0 }, () => cloister(b, parts, { width: 45, depth: 34 }));
    parts.at(b, { x: -9.5, z: 0.5 }, () => cloister(b, parts, { width: 46, depth: 35 }));
    parts.at(b, { x: -57, z: 5.5 }, () => cloister(b, parts, { width: 44, depth: 45, hall: false }));
    b.at({ x: 71.5, z: -0.5 }, () => primarySchool(b, parts));
    // The street front is one long line: walls close the gaps between the schools.
    for (const [x, w] of [[15, 4.5], [-34, 3.5]] as const) b.mat('limestone').box(w, 4.6, 1, { x, z: -16.4, skip: 'b' }).collideBox(w, 4.6, 1, { x, z: -16.4 });
    for (const [i, x] of [51, 28, 3.5, -22.5].entries()) if (b.lod < 2) parts.at(b, { x, z: -17.02 }, () => beanShops(b, parts, { signs: SIGNS[i]!, seat: i * 16 + 1 }));
    parts.flush(b);
  },
} satisfies LandmarkBuilder;

/** School for small children at the corner: a closed room and an open one, both domed. */
function primarySchool(b: ModelBuilderApi, parts: Parts): void {
  for (const [z, open] of [[-10.5, true], [3, false]] as const) b.at(0, 0, z, () => {
    const w = 13, d = 12.6, h = 7.4;
    b.mat('limestone').box(w, h, d, { skip: 'b' }).collideBox(w, h, d);
    if (b.lod < 2) moulding(b, rectOutline(w, d), h - 0.5, 0.8);
    b.mat('lead').box(w - 0.2, 0.2, d - 0.2, { y: h - 0.05, skip: 'b' });
    b.at(0, h, 0, () => {
      drum(b, { r: 5.2, h: 1.3, windows: 8, buttresses: false });
      b.at(0, 1.3, 0, () => leadDome(b, { r: 5.3, rise: 4.1, segments: 32 }));
    });
    if (b.lod === 2) return;
    const face = (x: number, y: number, fw: number, fh: number): void => {
      b.mat('marble').box(fw + 0.3, fh + 0.3, 0.1, { x, y: y - 0.15, z: -d / 2 - 0.02 }).mat('window', '#4d5a60').box(fw, fh, 0.1, { x, y, z: -d / 2 - 0.05 });
    };
    if (open) { for (const x of [-3.6, 0, 3.6]) face(x, 4.3, 1.5, 1.9); for (const x of [-3.6, 3.6]) face(x, 1.1, 1.5, 2.2); inscription(b, 2.4, 0.5, { y: 3, z: -d / 2 - 0.04 }); b.mat('wood-dark').box(1.5, 2.6, 0.12, { z: -d / 2 - 0.05, skip: 'b' }); }
    b.at({ x: w / 2 - d / 2, ry: -Math.PI / 2 }, () => { for (const x of [-3, 3]) { face(x, 1.1, 1.4, 2.1); face(x, 4.4, 1.3, 1.8); } });
  });
}
