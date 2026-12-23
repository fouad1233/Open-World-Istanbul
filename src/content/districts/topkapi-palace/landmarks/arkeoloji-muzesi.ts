import type { LandmarkBuilder } from '@contracts';
import { Parts } from '@kit/ottoman/index.ts';
import { museum } from '@kit/palace/index.ts';

/**
 * Archaeological Museums (Vallaury, 1891, wings 1903 and 1907): long neoclassical front with two temple porches after the Sarcophagus of the
 * Mourning Women, and two wings that embrace the garden of the Tiled Pavilion. Origin = middle of the map outline, -Z looks to the garden
 * (north-west). Plan from the map; the rooms behind the main front are simplified to one block.
 */
export default {
  build(b) {
    const parts = new Parts();
    parts.at(b, { x: 12, z: 4 }, () => museum(b, { w: 133, d: 21, porticoes: 2 }, parts));
    // South-west wing looks to +X, north-east wing to -X: both into the garden.
    parts.at(b, { x: -65.6, z: -11, ry: -Math.PI / 2 }, () => museum(b, { w: 73, d: 23, porticoes: 0 }, parts));
    parts.at(b, { x: 91, z: -17, ry: Math.PI / 2 }, () => museum(b, { w: 58, d: 24, porticoes: 0 }, parts));
    // Extension of 1991 behind the main front.
    b.mat('plaster', '#d6c8ab').box(100, 11.5, 16.6, { x: -17, z: 22.6, skip: 'b' }).collideBox(100, 11.5, 16.6, { x: -17, z: 22.6 }).mat('roof-tile-marseille').at(-17, 11.5, 22.6, () => b.roof('hip', 100, 16.6, 2.4, { overhang: 0.6 }));
    b.sign('ASÂR-I ATÎKA MÜZESİ', 7, 0.6, { x: -21, y: 12.2, z: -11.2, background: '#e9dfc9', color: '#8a6a2a' });
    for (const [i, x] of [-21, 45].entries()) b.light([x, 1.5, -20], { color: '#ffd9a3', intensity: 420, range: 26, when: 'night', direction: [0, 0.6, 0.8], angle: 0.8 }).anchor(`photo.${i + 1}`, [x, 0, -34], Math.PI);
    parts.flush(b);
  },
} satisfies LandmarkBuilder;
