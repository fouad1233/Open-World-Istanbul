import type { InteriorDef } from '@contracts';
import { mosque, type Hoop } from '@kit/ottoman/interior-mosque.ts';
import { minbar, preacherSeat } from '@kit/props/furniture/worship.ts';
import { OMPHALION, paint, PALETTE, SKEW, X, Z0, Z1 } from './hall.ts';

const PI = Math.PI, [ox, oz] = OMPHALION;
const HOOPS: Hoop[] = [
  ...[-9, 9].flatMap((x) => [-11, 0, 11].map((z) => ({ x, z, y: 3.6, r: 2.5, top: 44, light: true }))),
  { x: 0, z: -22, y: 3.6, r: 2.5, top: 33, light: true }, { x: 0, z: 23, y: 3.6, r: 2.5, top: 33, light: true },
  ...[-1, 1].flatMap((e) => [-11.5, 11.5].map((z) => ({ x: e * 26, z, y: 3.4, r: 1.5, top: 11.5, light: true }))),
];

export default mosque({
  id: 'mosque-ayasofya', name: { tr: 'Ayasofya', en: 'Hagia Sophia' }, headingDeg: 303.2,
  walls: { x: X, z0: Z0, z1: Z1, h: 56 }, door: { w: 4.2, h: 7 },
  paint, palette: PALETTE, hoops: HOOPS, skew: SKEW, rowZ: 22,
  light: { day: '#fff0d2', dayPower: 0.95, lamp: '#ffb866', lampPower: 0.95, haze: '#d9bd8a', beams: 1.35 },
  furnish(b) {
    b.at({ x: -8.4, z: 26.5, ry: 0 }, (c) => c.at({ s: 1.45 }, (d) => minbar(d, { h: 6 })));
    b.at({ x: 9.6, z: 14.4, ry: PI }, (c) => preacherSeat(c));
    // Tribune of the muezzins on slender columns.
    b.at(12, 0, 3.2, (c) => {
      c.mat('marble', '#d8d0c0').box(4.4, 0.3, 3.2, { y: 2.9, bevel: 0.03 });
      for (const x of [-1, 1]) for (const z of [-1, 1]) c.cylinder(0.14, 2.9, { x: x * 1.9, z: z * 1.35, segments: 12 }).collideBox(0.4, 2.9, 0.4, { x: x * 1.9, z: z * 1.35 });
      c.at({ y: 3.2 }, (d) => d.balustrade([[-2.1, 0, -1.5], [2.1, 0, -1.5], [2.1, 0, 1.5], [-2.1, 0, 1.5]], { style: 'lattice', h: 0.8, closed: true }));
    });
    // Rope round the coronation stones.
    const c4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;
    for (const [a, c] of c4) b.mat('brass').cylinder(0.03, 0.9, { x: ox + a * 3.2, z: oz + c * 3.2, segments: 10 }).cylinder(0.16, 0.03, { x: ox + a * 3.2, z: oz + c * 3.2, segments: 16 });
    b.mat('fabric', '#7a1f26');
    c4.forEach(([a, c], i) => { const [a1, c1] = c4[(i + 1) % 4]!; b.cable([ox + a * 3.2, 0.86, oz + c * 3.2], [ox + a1 * 3.2, 0.86, oz + c1 * 3.2], 0.22, 0.018, 10); });
    // Two urns from Pergamon beside the gate.
    for (const e of [-1, 1]) b.at(e * 12.6, 0, -29.4, (c) => c.mat('marble', '#d9d0bd').lathe([[0.62, 0], [0.62, 0.12], [0.42, 0.2], [0.75, 0.6], [0.95, 1.05], [0.9, 1.5], [0.5, 1.85], [0.52, 1.95], [0.3, 2.1], [0, 2.16]], { segments: 28 }).collideCylinder(0.95, 2.1));
  },
  visitors: [
    { archetype: 'tourist', position: [3, 0.02, -12], yaw: PI, activity: 'photo' }, { archetype: 'tourist', position: [ox - 3.9, 0.02, oz - 1], yaw: -PI / 2, activity: 'idle' },
    { archetype: 'elder-woman', position: [-12, 0.02, -6], yaw: PI, activity: 'sit-ground' }, { archetype: 'student', position: [-4.6, 0.02, -20], yaw: 2.6, activity: 'photo' },
    { archetype: 'local-woman', position: [-13, 0.02, -7.6], yaw: 2.4, activity: 'sit-ground' }, { archetype: 'local-man', position: [21, 0.02, -8], yaw: PI / 2, activity: 'idle' },
  ],
  facts: [
    { id: 'dome', at: [0, 1.2, 0], radius: 3, prompt: { tr: 'Başını kaldır', en: 'Look up' }, lines: [
      { tr: 'Kırk pencere, kırk kaburga. Işık alttan girince koca kubbe havada asılı duruyor.', en: 'Forty windows, forty ribs. With the light coming in below, the whole dome seems to float.' },
      { tr: 'Tam bin yıl boyunca dünyanın en büyük kubbesi buydu. Tepesi 55 metre yukarıda.', en: 'For a thousand years this was the largest dome in the world. Its crown is 55 metres above you.' },
    ] },
    { id: 'omphalion', at: [ox - 3.6, 0.8, oz], radius: 1.8, prompt: { tr: 'Renkli taşlara bak', en: 'Look at the coloured stones' }, lines: [{ tr: 'Omphalion. Bizans imparatorları tacı burada, bu taşların üstünde giyerdi.', en: 'The omphalion. The emperors of Byzantium were crowned on these stones.' }] },
    { id: 'boards', at: [0, 1.2, 15], radius: 2.4, prompt: { tr: 'Levhalara bak', en: 'Look at the great boards' }, lines: [{ tr: 'Kazasker Mustafa İzzet Efendi yazdı. Her biri yedi buçuk metre; kapıdan sığmadıkları için içeride yapıldılar.', en: 'Written by Kazasker Mustafa İzzet Efendi. Each is seven and a half metres wide; too large for the doors, they were made in here.' }] },
    { id: 'column', at: [17, 1.2, -9.2], radius: 1.8, prompt: { tr: 'Yeşil sütuna dokun', en: 'Touch the green column' }, lines: [{ tr: 'Teselya mermeri. On beş asırdır serin, on beş asırdır sessiz.', en: 'Marble from Thessaly. Cool for fifteen centuries, and silent just as long.' }] },
  ],
}) satisfies InteriorDef;
