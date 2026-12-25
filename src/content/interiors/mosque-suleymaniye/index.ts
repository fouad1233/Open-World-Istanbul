import type { InteriorDef } from '@contracts';
import { mosque, type Hoop } from '@kit/ottoman/interior-mosque.ts';
import { bookRest, minbar, preacherSeat } from '@kit/props/furniture/worship.ts';
import { paint, PALETTE, X, Z } from './hall.ts';

const PI = Math.PI;
const HOOPS: Hoop[] = [
  { x: 0, z: 0, y: 3.6, r: 6.6, top: 52, light: true },
  ...[-1, 1].map((e) => ({ x: 0, z: e * 18.4, y: 3.5, r: 3.2, top: 36, light: true })),
  ...[-1, 1].flatMap((e) => [-21.5, -10.4, 0, 10.4, 21.5].map((z) => ({ x: e * 21.6, z, y: 3.4, r: 1.6, top: z % 1 ? 25 : 24, light: z === 0 || Math.abs(z) > 20 }))),
];

export default mosque({
  id: 'mosque-suleymaniye', name: { tr: 'Süleymaniye Camii', en: 'Süleymaniye Mosque' }, headingDeg: 317.8,
  walls: { x: X, z0: -Z, z1: Z, h: 53.4 }, door: { w: 2.8, h: 4.8 },
  paint, palette: PALETTE, hoops: HOOPS, rowZ: 21,
  light: { day: '#f6efe2', dayPower: 0.92, lamp: '#ffc27a', lampPower: 0.8, haze: '#d8d2c6', beams: 0.9 },
  furnish(b) {
    b.at({ x: -6.4, z: Z - 3.6, s: 1.6 }, (c) => minbar(c, { h: 6.4 }));
    b.at({ x: 9, z: Z - 5, ry: PI }, (c) => preacherSeat(c));
    for (const x of [6.2, 7.2]) b.at({ x, z: 13, ry: PI }, (c) => bookRest(c));
    // Tribune of the muezzins beside the pier.
    b.at(-11, 0, 15.4, (c) => {
      c.mat('marble', '#ded8ca').box(4, 0.26, 4.6, { y: 2.8, bevel: 0.03 });
      for (const x of [-1, 1]) for (const z of [-1, 1]) c.cylinder(0.13, 2.8, { x: x * 1.7, z: z * 2, segments: 12 }).collideBox(0.35, 2.8, 0.35, { x: x * 1.7, z: z * 2 });
      c.at({ y: 3.06 }, (d) => d.balustrade([[-1.9, 0, -2.2], [1.9, 0, -2.2], [1.9, 0, 2.2], [-1.9, 0, 2.2]], { style: 'lattice', h: 0.75, closed: true }));
    });
  },
  visitors: [
    { archetype: 'tourist', position: [3.2, 0.02, -15], yaw: PI, activity: 'photo' }, { archetype: 'elder-man', position: [6.7, 0.02, 12.2], yaw: PI, activity: 'sit-ground' },
    { archetype: 'local-woman', position: [-9, 0.02, -17], yaw: PI, activity: 'sit-ground' }, { archetype: 'student', position: [11.4, 0.02, -6], yaw: 2, activity: 'idle' },
  ],
  facts: [
    { id: 'dome', at: [0, 1.2, -5], radius: 2.6, prompt: { tr: 'Başını kaldır', en: 'Look up' }, lines: [
      { tr: 'Sinan buna kalfalık eserim demiş. Kubbe 53 metrede, ama insanı ezmiyor; ferahlatıyor.', en: 'Sinan called it the work of his journeyman years. The dome is 53 metres up, yet it does not weigh on you; it lets you breathe.' },
      { tr: 'Kubbenin içine ağzı aşağı dönük küpler gömülü. Fısıltı bile arka safa ulaşsın diye.', en: 'Clay jars are set into the dome, mouths down, so that even a whisper reaches the last row.' },
    ] },
    { id: 'soot', at: [0, 1.2, -24], radius: 2.2, prompt: { tr: 'Kapının üstüne bak', en: 'Look above the gate' }, lines: [{ tr: 'Kandillerin isi hava akımıyla kapının üstündeki odada toplanırmış. O isten mürekkep yaparlarmış.', en: 'The draught carried the soot of the lamps into a room above the gate. They made ink from it.' }] },
    { id: 'glass', at: [3.4, 1.2, Z - 3.4], radius: 2, prompt: { tr: 'Renkli camlara bak', en: 'Look at the coloured glass' }, lines: [{ tr: 'Sarhoş İbrahim Usta’nın camları. Dört yüz elli yıldır sabah güneşini boyuyor.', en: 'Glass by Master İbrahim. For four hundred and fifty years it has been painting the morning sun.' }] },
    { id: 'column', at: [13, 1.2, 4.7], radius: 1.7, prompt: { tr: 'Granit sütuna dokun', en: 'Touch the granite column' }, lines: [{ tr: 'Dört sütun, dört ayrı yerden: biri İskenderiye’den, biri Baalbek’ten geldi derler.', en: 'Four columns from four places: one from Alexandria, they say, and one from Baalbek.' }] },
  ],
}) satisfies InteriorDef;
