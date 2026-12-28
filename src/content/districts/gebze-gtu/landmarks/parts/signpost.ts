/** Direction sign of the campus: grey column with a dark blue head and one white board per building, arrow at the end. */
import type { ModelBuilderApi } from '@contracts';

/** Name and way: `left`, `right` or `ahead`, for somebody who reads the front. */
export type Way = readonly [name: string, to: 'left' | 'right' | 'ahead'];

const ARROW = { left: '←', right: '→', ahead: '↑' } as const;

export function signpost(b: ModelBuilderApi, ways: readonly Way[]): void {
  const w = 2.3, h = 0.3, top = 0.75 + ways.length * (h + 0.05);
  for (const s of [-1, 1]) {
    b.mat('metal-painted', '#6f767b').box(0.09, top + 0.5, 0.09, { x: s * (w / 2 + 0.05) });
    b.collideBox(0.09, top, 0.09, { x: s * (w / 2 + 0.05) });
  }
  if (b.lod === 2) return void b.mat('metal-painted', '#e9ebea').box(w, top - 0.6, 0.05, { y: 0.7 });
  for (const r of [0, Math.PI]) b.at({ ry: r }, () => {
    b.sign('GEBZE TEKNİK ÜNİVERSİTESİ', w, 0.34, { y: top + 0.22, z: -0.045, background: '#1f2c55', color: '#ffffff' });
    ways.forEach(([name, to], i) => {
      const way = r === 0 ? to : to === 'left' ? 'right' : to === 'right' ? 'left' : 'ahead';
      b.sign(way === 'left' ? `${ARROW.left}  ${name}` : `${name}  ${ARROW[way]}`, w, h, { y: top - 0.12 - i * (h + 0.05), z: -0.045, background: '#f2f3f1', color: '#1f2c55' });
    });
  });
  b.mat('metal-painted', '#6f767b').box(w, top - 0.35, 0.05, { y: 0.68 });
}
