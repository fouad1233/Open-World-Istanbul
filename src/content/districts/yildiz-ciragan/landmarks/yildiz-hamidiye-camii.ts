import type { LandmarkBuilder } from '@contracts';
import { alem, drum, facade, leadDome, minaret } from '@kit/ottoman/index.ts';

const WALL = '#eadcb4', TRIM = '#f4efe2';

/**
 * Yıldız Hamidiye Mosque (1885): two-storey lodges in front, a high prayer hall with tall pointed windows and crest,
 * a tall drum with a small dome and one thin minaret. Origin: middle of the footprint, entrance to −Z.
 */
export default {
  build(b) {
    const block = (w: number, d: number, h: number, z: number, rows: Parameters<typeof facade>[1]['rows'], n: readonly number[]): void => {
      b.at(0, 0, z, () => {
        const sides = [[0, -d / 2, 0, w], [w / 2, 0, -Math.PI / 2, d], [0, d / 2, Math.PI, w], [-w / 2, 0, Math.PI / 2, d]] as const;
        sides.forEach(([x, sz, ry, len], i) => b.at(x, 0, sz, () => b.at({ ry }, () => facade(b, {
          length: len, h, thickness: 0.6, stone: 'plaster', tint: WALL, collide: false,
          rows: rows!.map((r) => ({ ...r, count: n[i % 2]! })),
        }))));
        b.collideBox(w, h, d);
        b.mat('marble', TRIM).box(w + 0.5, 0.45, d + 0.5, { y: h - 0.1 });
        b.mat('lead').box(w - 0.8, 0.25, d - 0.8, { y: h + 0.3 });
        if (b.lod < 2) for (const [x, sz, ry, len] of sides) b.at(x, h + 0.35, sz, () => b.at({ ry }, () => {
          for (let t = -len / 2 + 0.5; t < len / 2; t += 1.1) b.mat('marble', TRIM).cone(0.28, 0.9, { x: t, segments: 4 });
        }));
      });
    };
    b.mat('marble-grey').box(18, 0.8, 31);
    block(15, 9, 9, -9, [{ kind: 'glass', w: 1.3, h: 2.6, y: 1.4, count: 4 }, { kind: 'lattice', w: 1.3, h: 2.6, y: 5.3, count: 4 }], [4, 3]);
    block(15.5, 17, 13, 4, [{ kind: 'tall', w: 1.6, h: 7.4, y: 3, count: 4 }], [4, 5]);
    // Entrance porch.
    b.mat('marble', TRIM).box(6, 0.4, 3, { y: 5.4, z: -15 });
    for (const x of [-2.6, 2.6]) b.cylinder(0.25, 5.4, { x, z: -16, segments: 10 });
    b.mat('wood-painted', '#4a2d1c').box(2.2, 3.8, 0.25, { y: 0.8, z: -13.6 });
    b.at(0, 13.4, 4, () => drum(b, { r: 4.6, h: 4.2, windows: 16 }));
    b.at(0, 17.6, 4, () => leadDome(b, { r: 4.7, rise: 4.2 }));
    b.at(0, 22.4, 4, () => alem(b, 1.6));
    for (const x of [-7.4, 7.4]) for (const z of [-4, 12]) b.at(x, 13, z, () => { b.mat('plaster', WALL).cylinder(0.75, 2.4, { segments: 8 }); b.mat('lead').cone(0.95, 1.8, { y: 2.4, segments: 8 }); });
    b.at(9, 0.8, -4, () => minaret(b, { height: 32, radius: 0.85, balconies: 1, style: 'fluted' }));
    b.light([0, 2, -20], { color: '#ffdcae', intensity: 380, range: 28, when: 'night', direction: [0, 0.6, 0.8], angle: 0.7 });
    b.anchor('door.main', [0, 0, -17], 0).anchor('photo.1', [0, 0, -28], Math.PI);
  },
} satisfies LandmarkBuilder;
