import type { LandmarkBuilder } from '@contracts';
import { littleDome, madrasa, Parts, tomb } from '@kit/ottoman/index.ts';
import { block, chimney } from './parts/block.ts';

/**
 * Tomb of Ahmed I, 1619: a square room under one dome with a porch, and west of it the low domed house of the Koran school; behind both
 * the madrasa of the mosque. Outlines from the map. Origin: middle of the outline of the tomb; the porch looks to −Z, the square.
 */
export default {
  build(b) {
    const parts = new Parts();
    b.mat('plaza-stone').box(26, 0.5, 23, { x: 24, z: -2.4 }).collideBox(26, 0.5, 23, { x: 24, z: -2.4 }).box(41.5, 0.4, 19, { x: -14.6, z: 2.8 });
    parts.at(b, { x: 24, y: 0.5, z: -0.6 }, () => tomb(b, { sides: 4, r: 8.4, h: 10, portico: true }, parts));
    block(b, parts, { x0: -34.9, x1: 5.7, z0: -5.8, z1: 12.1, h: 6.2, stone: 'limestone-pale', rows: (l) => { const n = Math.round(l / 4); return [{ kind: 'grille', w: 1.2, h: 1.9, y: 1.3, count: n }, { kind: 'lattice', w: 0.8, h: 1.1, y: 4.1, count: n }]; } });
    for (let i = 0; i < 7; i++) for (const z of [-1.4, 7.7]) parts.at(b, { x: -31.6 + i * 5.7, y: 6.4, z }, () => parts.add('cell', { x: 0, z: 0 }, (p) => littleDome(p, 2.35, { drum: 0.6, alem: true })));
    if (b.lod < 2) for (let i = 0; i < 6; i++) chimney(b, -28.8 + i * 5.7, 6.4, 3.2, 1.9);
    parts.at(b, { x: -4, y: -1, z: 32 }, () => madrasa(b, { width: 48, depth: 34, stone: 'limestone-pale' }, parts));
    b.mat('limestone', '#bdb29b').box(48, 1.6, 34, { x: -4, y: -2.6, z: 32, skip: 'tb' });
    parts.flush(b);
    for (const s of [1, -1]) b.light([24 + s * 12, 0.7, -14], { color: '#ffce93', intensity: 520, range: 26, when: 'night', direction: [-s * 0.4, 0.8, 0.55], angle: 0.8 });
    b.light([24, 4, -11], { color: '#ffd9a0', intensity: 60, range: 9, when: 'night' });
    b.anchor('photo.1', [24, 0, -26], Math.PI).anchor('sit.1', [16, 0.5, -14.1], 0);
  },
} satisfies LandmarkBuilder;
