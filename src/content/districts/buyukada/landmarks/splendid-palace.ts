import type { LandmarkBuilder } from '@contracts';
import { climber } from '@kit/houses/index.ts';
import { block } from './parts/block.ts';

/** Splendid Palace (1908): white square hotel with green shutters and two dark red domes at the sea front. Front at -Z. */
export default {
  build(b) {
    const white = '#f3efe4', green = '#4f6f5c', red = '#8e2f2a';
    block(b, { w: 40, d: 21, floors: 4, storey: 3.5, wall: white, trim: '#ddd5c4', roof: '#a5553c', shutter: green, rise: 2.4 });
    for (const x of [-18, 18]) b.at(x, 0, -10, () => {
      b.mat('plaster', white).box(8, 17, 7, { skip: 'b' });
      b.mat('plaster', '#ddd5c4').box(8.6, 0.4, 7.6, { y: 16.8 });
      if (b.lod < 2) for (let f = 0; f < 4; f++) for (const dx of [-1.8, 1.8]) b.window(1.2, 2.1, { x: dx, y: f * 3.5 + 0.9, z: -3.52, shape: 'round' });
      b.mat('plaster', white).cylinder(3.1, 1.8, { y: 17.2 });
      b.mat('wood-painted', red).dome(3.4, { y: 19, rise: 3.6 });
      b.mat('iron-black').cylinder(0.09, 2.2, { y: 22.4, segments: 5 });
      b.collideBox(8, 17, 7);
    });
    // Balconies over the entrance and the terrace in front of it.
    b.mat('plaster', '#ddd5c4');
    for (let f = 1; f < 4; f++) b.box(24, 0.18, 1.3, { y: f * 3.5, z: -11.1 });
    if (b.detail) {
      for (let f = 1; f < 4; f++) b.balustrade([[-12, f * 3.5 + 0.18, -11.6], [12, f * 3.5 + 0.18, -11.6]]);
      for (const x of [-9, 9]) b.at(x, 0, -10.6, () => climber(b, { w: 4, h: 6, bloom: '#c2327a' }));
    }
    b.sign('SPLENDID PALACE', 9, 0.9, { y: 13, z: -11.9 });
    b.light([0, 3.2, -13], { color: '#ffd9a0', intensity: 90, range: 18, when: 'night' });
    b.anchor('door.main', [0, 0, -11.5], 0).anchor('photo.1', [0, 0, -30], Math.PI);
  },
} satisfies LandmarkBuilder;
