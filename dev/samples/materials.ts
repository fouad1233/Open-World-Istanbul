import type { ModelBuilderApi } from '@contracts';
import { MATERIALS } from '@kit/materials/table.ts';

/** A wall of samples: a flat panel with a ball in front of it and the name below. */
function wall(ids: readonly string[], columns: number) {
  return (b: ModelBuilderApi): void => {
    const rows = Math.ceil(ids.length / columns);
    ids.forEach((id, i) => {
      const x = ((columns - 1) / 2 - (i % columns)) * 2.2, y = (rows - 1 - Math.floor(i / columns)) * 2.5;
      b.at(x, y, 0, (p) => {
        p.mat(id).box(2.05, 2, 0.2, { y: 0.4 });
        p.at(-0.55, 0.85, -0.45, (s) => s.sphere(0.4, { segments: 40 }));
        p.at({ x: 0.45, y: 0.4, z: -0.35 }, (s) => s.box(0.7, 0.35, 0.5, { bevel: 0.03 }));
        p.sign(id, 2, 0.3, { y: 0.05, z: -0.12, background: '#20242a', color: '#ffffff', glow: 1 });
      });
    });
  };
}

const names = (test: (id: string, index: number) => boolean): string[] => MATERIALS.filter((m) => test(m.id, m.index)).map((m) => m.id);
const pages = Array.from({ length: Math.ceil(MATERIALS.length / 15) }, (_, p) => wall(names((_id, i) => Math.floor(i / 15) === p), 5));

/** Everything at once; `--export page0` ... `page7` show fifteen at a time. */
export default wall(names(() => true), 14);
export const [page0, page1, page2, page3, page4, page5, page6, page7] = pages;
