import type { InteriorDef } from '@contracts';
import { mosque, type Hoop } from '@kit/ottoman/interior-mosque.ts';
import { minbar, preacherSeat } from '@kit/props/furniture/worship.ts';
import { paint, PALETTE, X } from './hall.ts';

const PI = Math.PI;
const HOOPS: Hoop[] = [
  { x: 0, z: 0, y: 3.5, r: 7.4, top: 42, light: true },
  ...[-1, 1].flatMap((e) => [{ x: e * 16.6, z: 0, y: 3.4, r: 3.4, top: 29, light: true }, { x: 0, z: e * 16.6, y: 3.4, r: 3.4, top: 29, light: true }]),
  ...[-1, 1].flatMap((x) => [-1, 1].map((z) => ({ x: x * 19.4, z: z * 19.4, y: 3.3, r: 1.7, top: 19, light: true }))),
];

export default mosque({
  id: 'mosque-sultanahmet', name: { tr: 'Sultanahmet Camii', en: 'Blue Mosque' }, headingDeg: 313.5,
  walls: { x: X, z0: -X, z1: X, h: 43.4 }, door: { w: 2.6, h: 4.4 },
  paint, palette: PALETTE, hoops: HOOPS, rowZ: 19.5,
  light: { day: '#eef2f6', dayPower: 0.92, lamp: '#ffc070', lampPower: 0.85, haze: '#c9cfd6', beams: 0.8 },
  furnish(b) {
    b.at({ x: -5.6, z: X - 3.4, s: 1.5 }, (c) => minbar(c, { h: 6.2 }));
    b.at({ x: 8, z: X - 4.6, ry: PI }, (c) => preacherSeat(c));
    // Tribune of the muezzins at the right pier.
    b.at(-9.2, 0, 13.7, (c) => {
      c.mat('marble', '#e2dccd').box(3.6, 0.26, 5.4, { y: 2.7, bevel: 0.03 });
      for (const x of [-1, 1]) for (const z of [-1, 0, 1]) c.cylinder(0.12, 2.7, { x: x * 1.55, z: z * 2.4, segments: 12 }).collideBox(0.35, 2.7, 0.35, { x: x * 1.55, z: z * 2.4 });
      c.at({ y: 2.96 }, (d) => d.balustrade([[-1.7, 0, -2.6], [1.7, 0, -2.6], [1.7, 0, 2.6], [-1.7, 0, 2.6]], { style: 'lattice', h: 0.75, closed: true }));
    });
    // Low rail between visitors and those who pray.
    for (const e of [-1, 1]) {
      b.mat('wood-dark', '#6a4028');
      for (let i = 0; i <= 6; i++) b.box(0.07, 0.75, 0.07, { x: e * (2 + i * 1.5), z: -9.5 });
      b.box(9.1, 0.06, 0.08, { x: e * 6.5, y: 0.72, z: -9.5 }).box(9.1, 0.05, 0.05, { x: e * 6.5, y: 0.32, z: -9.5 }).collideBox(9.1, 0.8, 0.1, { x: e * 6.5, z: -9.5 });
    }
  },
  visitors: [
    { archetype: 'tourist', position: [2.4, 0.02, -13], yaw: PI, activity: 'photo' }, { archetype: 'tourist', position: [-3.4, 0.02, -12.2], yaw: 2.7, activity: 'photo' },
    { archetype: 'local-woman', position: [-9, 0.02, -14], yaw: PI, activity: 'sit-ground' }, { archetype: 'elder-woman', position: [-10.2, 0.02, -14.4], yaw: 2.8, activity: 'sit-ground' },
    { archetype: 'student', position: [7.6, 0.02, -15.2], yaw: 2.9, activity: 'idle' }, { archetype: 'elder-man', position: [16.8, 0.02, 6.4], yaw: PI, activity: 'sit-ground' },
  ],
  facts: [
    { id: 'dome', at: [0, 1.2, -4], radius: 2.6, prompt: { tr: 'Başını kaldır', en: 'Look up' }, lines: [
      { tr: 'Kubbe 43 metre yukarıda. İki yüz altmış pencereden giren ışık çinilerin mavisini havaya karıştırıyor.', en: 'The dome is 43 metres up. The light of two hundred and sixty windows stirs the blue of the tiles into the air.' },
      { tr: 'Kandillerin arasına devekuşu yumurtası asarlarmış; örümcek ağ kurmasın diye.', en: 'They used to hang ostrich eggs among the lamps, to keep the spiders away.' },
    ] },
    { id: 'foot', at: [10.4, 1.2, -13.4], radius: 2, prompt: { tr: 'Fil ayağına dokun', en: 'Touch the elephant foot' }, lines: [{ tr: 'Çapı beş metre. Dört kişi el ele tutuşsa etrafını saramaz; bu yüzden adı fil ayağı.', en: 'Five metres thick. Four people holding hands cannot reach around it, hence the name: elephant foot.' }] },
    { id: 'tiles', at: [X - 1.4, 1.2, 9.4], radius: 2, prompt: { tr: 'Çinilere bak', en: 'Look at the tiles' }, lines: [{ tr: 'İznik ustalarından yirmi binden fazla çini. Lale, karanfil, servi… Kışın bile bahçe.', en: 'More than twenty thousand tiles by the masters of İznik. Tulips, carnations, cypresses: a garden even in winter.' }] },
  ],
}) satisfies InteriorDef;
