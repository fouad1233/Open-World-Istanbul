import type { LandmarkBuilder } from '@contracts';
import { archRing, Parts } from '@kit/ottoman/index.ts';
import { block, chimney } from './parts/block.ts';
import { row } from './parts/row.ts';

/**
 * Pavilion of the sultan at the east corner of the mosque, the first of its kind: he rested here before and after the prayer and rode up a
 * ramp to his lodge. Outline from the map; −Z looks to the north-west. The slope hides part of the vaulted ground floor.
 */
const VAULT = 5.4, TOP = 11.6, STONE = 'limestone-pale';

export default {
  build(b) {
    const parts = new Parts(), rooms = (l: number) => { const n = Math.max(2, Math.round(l / 3.1)); return [{ kind: 'grille', w: 1.2, h: 2, y: 1, count: n }, { kind: 'lattice', w: 0.9, h: 1.2, y: 4, count: n }] as const; };
    block(b, parts, { x0: -7, x1: 8, z0: -8.8, z1: 12.6, h: VAULT, stone: 'ashlar-rough', tint: '#cbc0aa' });
    block(b, parts, { x0: -7.1, x1: 8.1, z0: -8.9, z1: 12.7, y0: VAULT, h: TOP, stone: STONE, rows: rooms, roof: 3.4, eave: 1.3 });
    block(b, parts, { x0: -12.5, x1: -7, z0: -6.7, z1: -0.5, h: VAULT + 4, stone: STONE, rows: (l) => [{ kind: 'grille', w: 1.1, h: 1.7, y: VAULT + 0.8, count: Math.round(l / 2.8) }], roof: 1.6, eave: 0.8 });
    // Pointed arches of the vaults towards the sea and the garden.
    if (b.lod < 2) for (const [x, z, ry, n] of [[0.5, 12.6, Math.PI, 3], [8, 2, -Math.PI / 2, 4]] as const) b.at({ x, z, ry }, () => row(b, n, 4.9, () => {
      b.mat(STONE, '#cfc6b2').arch(3.1, 4.1, 0.6, { shape: 'pointed', pier: 0.7, top: 0.8, z: -0.3 }).mat('black', '#453f36').box(3.1, 3.4, 0.06, { z: -0.04, skip: 'k' });
      if (b.detail) archRing(b, 3.1, 1.75, 2.35, 0.4, -0.62, 11);
    }));
    chimney(b, -4, TOP + 1.2, 3, 3.2);
    chimney(b, 5, TOP + 1.2, 8, 3.2);
    parts.flush(b, 2);
    b.light([0, 0.5, 19], { color: '#ffce93', intensity: 300, range: 18, when: 'night', direction: [0, 0.75, -0.65], angle: 0.9 });
  },
} satisfies LandmarkBuilder;
