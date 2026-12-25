import type { LandmarkBuilder, Vec2 } from '@contracts';
import { synagogueFront } from '@kit/church/index.ts';
import type { Surface } from '@kit/church/shapes.ts';
import { leadDome } from '@kit/ottoman/index.ts';
import { band, bayPlaces, windows } from './parts/elevation.ts';

/**
 * Neve Shalom Synagogue, 1951: a closed stone front with steel doors on Büyük Hendek Street, the large domed hall behind it.
 * Origin: middle of both footprints of the map, -Z looks north-east to the street. The ground falls 3.7 m from the street to the back of the hall.
 */
const STREET = 3.6, FRONT = -18.7, H = 11.6;
const WALL: Surface = ['limestone-smooth', '#d8d0bd'], TRIM: Surface = ['limestone-pale', '#e6dfcf'];
const HOUSE: Vec2[] = [[16.9, FRONT], [-3.9, FRONT], [-3.9, -4.9], [16.9, -4.9]];
const HALL: Vec2[] = [[1.6, 18.8], [-0.4, -5], [-18.9, -4.4], [-17.5, 8.3], [-16.7, 20.5]];

export default {
  build(b) {
    b.mat(...WALL).extrude(HOUSE, STREET + H).collideBox(20.8, STREET + H, 13.7, { x: 6.5, z: -11.8 });
    b.at({ x: 6.5, y: STREET, z: FRONT - 0.3 }, () => synagogueFront(b, { style: 'modern', w: 20.6, h: H }));
    b.mat('plaster', '#d6cdb9').extrude(HALL, 13.4).collideBox(17.6, 13.4, 24.4, { x: -8.4, z: 7.8 });
    b.at(-8.6, 13.4, 7.6, () => {
      b.mat('plaster', '#dcd4c2').cylinder(6.1, 1.5, { segments: b.lod === 2 ? 48 : 32 });
      if (b.lod < 2) b.mat('window').ring(16, 6.1, () => b.box(1.2, 0.8, 0.05, { y: 0.35, z: -0.01 }));
      b.at(0, 1.5, 0, () => leadDome(b, { r: 6.2, rise: 2.8, alem: 0 }));
    });
    HALL.forEach((a, i) => {
      const c = HALL[(i + 1) % HALL.length]!, length = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (i !== 1) windows(b, { w: 1.1, h: 4.6, trim: TRIM, glass: 'stained-glass', joinery: '#5a5348' }, bayPlaces(a, c, Math.round(length / 3.6), [6]));
    });
    for (const [plan, y] of [[HALL, 13.4], [HOUSE, STREET + H]] as const) band(b, TRIM, plan, y, [[-0.3, 0], [0.12, -0.1], [0.12, 0.35], [-0.3, 0.35]]);
    b.anchor('photo.1', [6.5, STREET, FRONT - 9], Math.PI);
  },
} satisfies LandmarkBuilder;
