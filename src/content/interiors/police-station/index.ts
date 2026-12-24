import type { GameContext, InteriorDef, LocalText } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import '@contracts/ext/dialog.ts';
import '@contracts/ext/economy.ts';
import { benches } from '@kit/rooms/index.ts';
import { barDoor, bars, board, dutyDesk, flag, lockers, officeDesk, swivel } from './parts.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.1, W = -4.5, E = 4.5, N = -5.0, S = 5.0;
const WALL = '#dfe3e0', TRIM = '#40566f', BLUE = '#1f3f6e';
/** West side of the cell in the south-east corner, and the gap for its door on z. */
const CELL = 1.75, CELL_N = 1.55, DOOR = [2.1, 3.0] as const;

const dado = { h: 1.2, mat: 'plastic', tint: '#6d87a3' };
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'terrazzo', tint: '#aeb2ac', h: H, ceiling: { mat: 'plaster', tint: '#f0f1ec' } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: WALL, trim: TRIM, dado, openings: [{ x: 4.5, w: 0.96, h: 2.12, fit: 'hole' }, { x: 2.0, y: 1.2, w: 2.2, h: 1.2, frame: '#5d686f' }, { x: 7.0, y: 1.2, w: 2.2, h: 1.2, frame: '#5d686f' }] },
    { from: [W, N], to: [W, S], h: H, tint: WALL, trim: TRIM, dado },
    { from: [W, S], to: [E, S], h: H, tint: WALL, trim: TRIM, dado },
    { from: [E, S], to: [E, N], h: H, tint: WALL, trim: TRIM, dado },
    // The wall between offices and cell.
    { from: [CELL, CELL_N], to: [E, CELL_N], h: H, t: 0.15, tint: WALL, trim: TRIM, inner: true },
  ],
};

const furniture: Furnishing[] = [
  { kind: 'clock', at: [0.4, 2.35, S - 0.02], yaw: SOUTH, w: 0.4, color: '#2b2e33' },
  { kind: 'radiator', at: [2.5, N + 0.02], yaw: NORTH, w: 1.2 },
  { kind: 'plant', at: [W + 0.4, N + 0.4], h: 1.3 },
  { kind: 'bookshelf', at: [0.75, S - 0.02], yaw: SOUTH, w: 1.1, h: 2.0 },
  { kind: 'chair', at: [2.35, -2.75], yaw: -PI / 2, color: '#2b3440' },
  { kind: 'chair', at: [2.35, -2.05], yaw: -PI / 2, color: '#2b3440' },
];

/** Invented people, birds and offences. */
const WANTED: readonly LocalText[] = [
  { tr: 'ARANIYOR: “Gümüş Gaga”. Eminönü’nde 412 simit çaldı. Kanatlı ve kaçma ihtimali yüksek.', en: 'WANTED: “Silver Beak”. Stole 412 simits at Eminönü. Winged, likely to flee.' },
  { tr: 'KAYIP: Bir adet şemsiye, siyah. Bulan lodosta açmasın.', en: 'LOST: one umbrella, black. Finder, please do not open it in the south wind.' },
  { tr: 'DUYURU: Köprüde olta sallarken arkanıza bakınız. Bu ay yakalanan yolcu sayısı: 7.', en: 'NOTICE: look behind you before casting from the bridge. Passengers caught this month: 7.' },
  { tr: 'ARANIYOR: Taksimetreyi “bozuk abi” diyen şoför. Tarif: hepsi.', en: 'WANTED: the driver whose meter is “broken, brother”. Description: all of them.' },
];
const OFFICER: LocalText = { tr: 'Komiser Sevda', en: 'Inspector Sevda' };
const FINE = 750;

async function surrender({ services, events }: GameContext): Promise<void> {
  const dialog = services.tryGet('dialog'), wanted = services.tryGet('wanted'), economy = services.tryGet('economy');
  if (!dialog) return;
  const stars = wanted?.level ?? 0;
  if (!stars) {
    const pick = await dialog.ask({
      speaker: OFFICER, text: { tr: 'Buyurun, ihbar mı, şikâyet mi, çay mı?', en: 'Yes? A report, a complaint or a tea?' },
      options: [{ text: { tr: 'Bir martı simidimi çaldı', en: 'A gull stole my simit' } }, { text: { tr: 'Çay varsa içerim', en: 'I would not say no to a tea' } }, { text: { tr: 'Yanlış geldim', en: 'Wrong door, sorry' } }],
    });
    if (pick === 0) events.emit('ui:subtitle', { speaker: OFFICER.tr, text: { tr: 'Eşkâli? Beyaz, gri kanatlı, sarı gagalı… Bugünkü on dördüncü. Dosyaya ekliyorum.', en: 'Description? White, grey wings, yellow beak… The fourteenth today. I am adding it to the file.' }, seconds: 5 });
    if (pick === 1) {
      services.tryGet('inventory')?.add('tea');
      events.emit('ui:subtitle', { speaker: OFFICER.tr, text: { tr: 'Al bakalım, devletin çayı demli olur.', en: 'Here you are. The state brews it strong.' }, seconds: 4 });
    }
    return;
  }
  const fine = stars * FINE, pick = await dialog.ask({
    speaker: OFFICER,
    text: stars > 3 ? { tr: `Sen ha? Bütün şehir seni arıyor, sen kendi ayağınla geliyorsun! ${stars} yıldız, bu ucuza kapanmaz.`, en: `You? The whole city is after you and you walk in by yourself! ${stars} stars, that will not come cheap.` } : { tr: 'Teslim olmaya geldiysen iyi ettin. Yaz oğlum: pişman, terli, dürüst.', en: 'If you have come to give yourself up, well done. Write this down: sorry, sweaty, honest.' },
    options: [{ text: { tr: `Cezayı öde, ${fine} ₺`, en: `Pay the fine, ${fine} ₺` }, disabled: Boolean(economy && economy.money < fine) }, { text: { tr: 'Ben sadece bakıyordum', en: 'I was only looking around' } }],
  });
  if (pick !== 0 || (economy && !economy.spend(fine, 'fine'))) return;
  wanted?.set(0);
  events.emit('ui:subtitle', { speaker: OFFICER.tr, text: { tr: 'Tamam, dosya kapandı. Bir daha seni burada görmeyeyim. Çaya gelirsen başka.', en: 'Right, case closed. I do not want to see you here again. Except for tea.' }, seconds: 5 });
}

export default {
  id: 'police-station',
  name: { tr: 'Polis karakolu', en: 'Police station' },
  size: { x: 9.6, y: 3.4, z: 10.6 },
  spawn: { position: [0, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'street', height: 1.5, headingDeg: 320 },
  // A side street of Tarlabaşı Boulevard.
  door: { at: [41.03674, 28.97976], headingDeg: 329 },
  blip: 'police',
  plan,
  furniture,

  build(b) {
    b.at({ x: -1.7, z: 0.35 }, (c) => {
      c.mat('wood-dark', '#4a3222').box(3.7, 0.12, 1.9, { z: 0.6 }).collideBox(3.7, 0.12, 1.9, { z: 0.6 }).at(0, 0.0, 0, (k) => dutyDesk(k, 3.6)).at({ x: -0.95, y: 0.12, z: 0.75 }, swivel);
    });
    b.at({ x: -3.1, z: 3.3 }, (c) => officeDesk(c, 2)).at({ x: -3.2, z: 4.05 }, swivel);
    b.at({ x: -0.6, z: 3.3 }, (c) => officeDesk(c, 0)).at({ x: -0.7, z: 4.05, ry: 0.5 }, swivel);
    b.at({ x: W + 0.02, z: 1.6, ry: WEST }, (c) => lockers(c, 4));
    b.at({ x: -3.75, z: S - 0.4 }, flag);
    b.at({ x: W + 0.02, y: 1.35, z: -2.6, ry: WEST }, (c) => board(c, 1.8, 1.0));
    b.mat('wood-light', '#8f6740').box(0.42, 0.045, 2.2, { x: W + 0.35, y: 0.43, z: -2.6, bevel: 0.01 }).box(0.03, 0.3, 2.2, { x: W + 0.13, y: 0.56, z: -2.6, bevel: 0.008 }).mat('iron-black');
    for (const z of [-3.5, -1.7]) b.box(0.4, 0.43, 0.05, { x: W + 0.35, z });
    b.collideBox(0.5, 0.6, 2.2, { x: W + 0.33, z: -2.6 });
    // The cell: bars to the west, a bunk, tally marks, a tin mug.
    b.at({ x: CELL, z: (CELL_N + S) / 2, ry: -PI / 2 }, (c) => bars(c, S - CELL_N, DOOR[0] - (CELL_N + S) / 2, DOOR[1] - (CELL_N + S) / 2));
    b.node('cell-door', [CELL, 0, DOOR[0]], (c) => c.at({ ry: -PI / 2 }, (k) => barDoor(k, DOOR[1] - DOOR[0])));
    b.at({ x: E - 0.4, z: 3.9 }, (c) => {
      c.mat('metal-painted', '#5d686f').box(0.78, 0.05, 1.95, { y: 0.4 });
      for (const z of [-0.9, 0.9]) c.box(0.78, 0.4, 0.05, { z });
      c.mat('fabric', '#8a8f78').box(0.76, 0.1, 1.9, { y: 0.45, round: 0.035 }).mat('fabric', '#d8d4c4').box(0.6, 0.1, 0.34, { y: 0.54, z: 0.72, round: 0.04 }).mat('fabric', '#4d5a4a').box(0.78, 0.05, 0.7, { y: 0.545, z: -0.55, round: 0.02 }).collideBox(0.8, 0.5, 1.95);
    });
    b.mat('black', '#4a4a48');
    for (let g = 0; g < 6; g++) for (let i = 0; i < 5; i++) b.at({ x: E - 0.004, y: 1.42 - Math.floor(g / 3) * 0.17, z: 2.4 + (g % 3) * 0.2 + (i < 4 ? i * 0.03 : 0.045), rx: i < 4 ? 0 : 1.05 }, (c) => c.box(0.003, 0.11, 0.006, { y: i < 4 ? 0 : -0.055 }));
    b.sign('NEZARETHANE', 1.2, 0.2, { x: CELL - 0.035, y: 2.55, z: 2.55, ry: -PI / 2 + PI, background: '#40566f', color: '#ffffff', font: 'sans', glow: 0.3 });
    // File cabinets and an evidence shelf against the wall of the cell.
    b.at({ x: 2.9, z: CELL_N - 0.17 }, (c) => {
      for (let i = 0; i < 4; i++) c.at(-0.75 + i * 0.5, 0, 0, (k) => {
        k.mat('metal-painted', '#8f9aa2').box(0.48, 1.32, 0.55, { z: -0.28 });
        for (let d = 0; d < 4; d++) k.mat('metal-painted', '#a3adb4').box(0.44, 0.3, 0.014, { y: 0.03 + d * 0.32, z: -0.561, bevel: 0.004 }).mat('steel').box(0.14, 0.016, 0.02, { y: 0.24 + d * 0.32, z: -0.575 }).mat('white').box(0.1, 0.04, 0.003, { y: 0.14 + d * 0.32, z: -0.5695 });
      });
      for (let i = 0; i < 5; i++) c.mat('paper', '#c9a87a').box(0.34, 0.24, 0.36, { x: -0.8 + i * 0.4, y: 1.32, z: -0.27, ry: (i % 3) * 0.08 }).mat('paper', '#f4eedc').box(0.14, 0.08, 0.002, { x: -0.8 + i * 0.4, y: 1.41, z: -0.455 });
      c.collideBox(2.05, 1.6, 0.58, { z: -0.28 });
    });
    // Belt posts for the queue, water cooler.
    for (const [i, x] of [-2.6, -1.4, -0.2].entries()) b.at(x, 0, -1.35, (c) => {
      c.mat('steel').lathe([[0.17, 0], [0.17, 0.02], [0.05, 0.045], [0.022, 0.07], [0.022, 0.92], [0.035, 0.93], [0.035, 1.0], [0, 1.01]], { segments: 18 }).collideCylinder(0.1, 1);
      if (i < 2) c.mat('fabric', BLUE).box(1.14, 0.05, 0.004, { x: 0.6, y: 0.9 }).collideBox(1.2, 1, 0.04, { x: 0.6 });
    });
    b.at({ x: E - 0.25, z: 0.75, ry: EAST }, (c) => c.mat('metal-painted', '#e6e8e4').box(0.32, 0.98, 0.32, { bevel: 0.02 }).mat('glass', '#a8d4e8').lathe([[0.05, 0.98], [0.06, 1.02], [0.14, 1.08], [0.14, 1.36], [0.12, 1.4], [0, 1.41]], { segments: 18 }).mat('plastic', '#2b6cb0').box(0.03, 0.05, 0.04, { x: -0.06, y: 0.78, z: -0.17 }).mat('plastic', '#c8322b').box(0.03, 0.05, 0.04, { x: 0.06, y: 0.78, z: -0.17 }).mat('iron-black').box(0.24, 0.02, 0.1, { y: 0.62, z: -0.16 }).collideBox(0.34, 1.4, 0.34));
    // Desk for statements by the east window.
    b.at({ x: 3.2, z: -2.4, ry: PI / 2 }, (c) => officeDesk(c, 1)).at({ x: 3.95, z: -2.4, ry: PI / 2 }, swivel);
    b.at({ x: E - 0.02, y: 1.35, z: -0.55, ry: EAST }, (c) => {
      // Street map of the district with pins.
      c.mat('metal-painted', TRIM).box(1.6, 1.05, 0.02, { z: -0.01 }).mat('paper', '#e9e4d2').box(1.52, 0.97, 0.004, { y: 0.04, z: -0.022 }).mat('paper', '#9fc3d6').box(0.34, 0.97, 0.002, { x: 0.45, y: 0.04, z: -0.025 }).mat('paper', '#c9b98f');
      for (let i = 0; i < 9; i++) c.box(1.05, 0.012, 0.001, { x: -0.22, y: 0.14 + i * 0.095, z: -0.0245 }).box(0.012, 0.93, 0.001, { x: -0.7 + i * 0.115, y: 0.06, z: -0.0246 });
      for (let i = 0; i < 12; i++) c.mat('plastic', i % 3 ? '#c8322b' : '#2b6cb0').sphere(0.012, { x: b.random(-0.68, 0.22), y: b.random(0.12, 0.92), z: -0.032, segments: 6 });
    });
    b.sign('POLİS', 2.0, 0.5, { x: -1.7, y: 2.45, z: S - 0.03, background: BLUE, color: '#ffffff', font: 'sans', glow: 0.8 });
    b.sign('NÖBETÇİ AMİRİ', 1.6, 0.17, { x: -1.7, y: 0.93, z: -0.12, background: BLUE, color: '#ffffff', font: 'sans', glow: 0.2 });
    for (const [x, z] of [[-2.6, -2.6], [1.8, -2.6], [-2.6, 1.3], [0.4, 1.3], [-1.6, 3.6]] as const) b.at(x, H, z, (c) => c.mat('metal-painted', '#e6e8e4').box(1.25, 0.05, 0.2, { y: -0.05 }).mat('led-white', '#f2f6f8').box(1.18, 0.006, 0.15, { y: -0.055 }).light([0, -0.35, 0], { color: '#edf3f7', intensity: 4, range: 6, when: 'always' }));
    b.at(3.1, H, 3.3, (c) => c.mat('iron-black').cylinder(0.09, 0.06, { y: -0.06, segments: 12 }).mat('led-white', '#ffe2b0').at({ y: -0.06, rx: PI }, (k) => k.dome(0.08, { segments: 12 })).light([0, -0.35, 0], { color: '#ffd9a0', intensity: 2.6, range: 4.5, when: 'always' }));

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 0, 0, N + 0.02, NORTH);
    f('radio', 3.35, 1.56, CELL_N - 0.4);
    f('lamp-wall.desk', E - 0.02, 2.55, -2.4, EAST);
    f('switch.desk', 0.72, 1.3, N + 0.02, NORTH);
    f('daylight.left', -2.5, 1.8, N + 0.7);
    f('daylight.right', 2.5, 1.8, N + 0.7);
  },

  npcs: [
    { archetype: 'police', position: [-2.65, 0.14, 1.1], yaw: 0, activity: 'sit' },
    { archetype: 'police', position: [-0.9, 0.14, 1.0], yaw: 0, activity: 'talk' },
    { archetype: 'police', position: [-3.2, 0.02, 4.05], yaw: 0, activity: 'sit-tea' },
    { archetype: 'local-man', position: [E - 0.45, 0.02, 3.5], yaw: PI / 2, activity: 'sit' },
  ],

  live: (ctx, room) => {
    benches(ctx, room, [[W + 0.37, 0.475, -3.2, WEST], [W + 0.37, 0.475, -2.6, WEST], [W + 0.37, 0.475, -2.0, WEST]], 'waiting');
    const door = room.model.node('cell-door');
    let open = false, turn = 0;
    const [x, y, z] = room.toWorld([CELL, 1.2, 2.55]);
    const off = ctx.services.tryGet('interaction')?.add({
      id: 'police-station/cell', position: { x, y, z }, radius: 1.3, facing: true, prompt: () => (open ? { tr: 'Demir kapıyı kapat', en: 'Close the cell' } : { tr: 'Demir kapıyı aç', en: 'Open the cell' }),
      use: () => {
        open = !open;
        ctx.services.tryGet('audio')?.play('impact.metal', { position: { x, y, z }, volume: 0.5, rate: 0.6 });
        if (open) ctx.events.emit('ui:subtitle', { speaker: 'Nezarethanedeki', text: { tr: 'Abi vallahi sadece gölgesine park etmiştim!', en: 'Brother, I swear, I only parked in its shadow!' }, seconds: 4 });
      },
    });
    if (off) room.own(off);
    return { update: (dt) => void (door && (door.rotation.y = turn += ((open ? 1.7 : 0) - turn) * Math.min(1, dt * 5))) };
  },

  interactables: (ctx) => {
    let read = 0;
    return [
      { id: 'desk', position: { x: -1.7, y: 1.1, z: -0.15 }, radius: 1.7, prompt: { tr: 'Nöbetçi amirle konuş', en: 'Talk to the officer on duty' }, detail: () => ((ctx.services.tryGet('wanted')?.level ?? 0) > 0 ? { tr: 'Teslim ol, cezanı öde', en: 'Give yourself up and pay' } : { tr: 'İhbar ve şikâyet', en: 'Reports and complaints' }), use: () => surrender(ctx) },
      { id: 'board', position: { x: W + 0.3, y: 1.6, z: -2.6 }, radius: 1.5, facing: true, prompt: { tr: 'İlan panosunu oku', en: 'Read the notice board' }, use: () => ctx.events.emit('ui:subtitle', { speaker: 'İlan panosu', text: WANTED[read++ % WANTED.length]!, seconds: 6 }) },
    ];
  },
} satisfies InteriorDef;
