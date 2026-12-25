import type { LandmarkBuilder } from '@contracts';

/** Maslak Pavilions (19th century): the two-storey main lodge in pale ochre with white stone trim and deep eaves, a glass
 *  conservatory beside it and a small timber kiosk. Origin: middle of the main lodge, front −Z. Position in the grove not verified. */
export default {
  build(b) {
    const front = (w: number, h: number, y: number, z: number): void => {
      for (let x = -w / 2 + 1.5; x <= w / 2 - 1.4; x += 2.6) {
        b.window(1.2, h, { x, y, z });
        if (b.detail) b.mat('marble').box(1.6, 0.22, 0.2, { x, y: y + h + 0.1, z }).box(1.6, 0.14, 0.26, { x, y: y - 0.16, z });
      }
    };
    b.mat('limestone').box(18.6, 1, 12.6);
    b.mat('plaster', '#d9b77e').box(18, 8.2, 12, { y: 1 });
    b.mat('marble').box(18.3, 0.35, 12.3, { y: 4.9 }).box(18.6, 0.4, 12.6, { y: 9.1 });
    for (const x of [-9, -3, 3, 9]) b.mat('marble').box(0.4, 8.2, 0.3, { x, y: 1, z: -6.05 });
    front(18, 2.4, 1.8, -6.02);
    front(18, 2.6, 5.8, -6.02);
    b.at({ ry: Math.PI }, () => { front(18, 2.4, 1.8, -6.02); front(18, 2.6, 5.8, -6.02); });
    b.mat('roof-tile', '#8f5a45').roof('hip', 18, 12, 3.2, { y: 9.5, overhang: 0.9 });
    // Entrance: steps and a balcony on two columns.
    b.mat('marble').box(5, 0.5, 2.2, { z: -7 }).box(6, 0.3, 2.4, { y: 5, z: -7 });
    for (const x of [-2.6, 2.6]) b.mat('marble').cylinder(0.18, 4.5, { x, y: 0.5, z: -7.8, segments: 10 });
    b.balustrade([[-3, 5.3, -6], [-3, 5.3, -8.1], [3, 5.3, -8.1], [3, 5.3, -6]], { style: 'bars' });
    // Conservatory.
    b.mat('limestone').box(9, 0.8, 8, { x: 15 });
    b.mat('glass').box(8.6, 4, 7.6, { x: 15, y: 0.8 });
    for (let x = 11; x <= 19.2; x += 1.6) for (const z of [-3.85, 3.85]) b.mat('paint', '#e8e6de').box(0.12, 4, 0.12, { x, y: 0.8, z });
    b.mat('glass').roof('gable', 9, 8, 2.2, { x: 15, y: 4.8, overhang: 0.2 });
    // Timber kiosk.
    b.mat('plaster', '#8a5a3a').box(5, 3.4, 5, { x: -17, z: 4 });
    b.mat('roof-tile', '#7d4c3c').roof('pyramid', 5, 5, 2, { x: -17, y: 3.4, z: 4, overhang: 1.1 });
    for (const x of [-18.2, -15.8]) b.window(1, 1.8, { x, y: 0.9, z: 1.48 });
    b.collideBox(18.6, 9, 12.6).collideBox(9, 5, 8, { x: 15 }).collideBox(5, 3.4, 5, { x: -17, z: 4 });
    b.light([0, 4.4, -7.4], { color: '#ffcf8a', intensity: 40, range: 14, when: 'night' });
    b.anchor('photo.1', [0, 0, -18], Math.PI).anchor('door.main', [0, 0, -8.4]);
  },
} satisfies LandmarkBuilder;
