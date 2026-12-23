import type { GameContext, InteriorDef, InteriorRoom, LocalText, Vec3 } from '@contracts';
import type { Furnishing, RoomPlan } from '@contracts/ext/interiors.ts';
import '@contracts/ext/economy.ts';
import '@contracts/ext/dialog.ts';
import { callOf, points, type Manner, type Throw } from './dice.ts';
import { backgammon, boiler, counter, gameTable, glassShelf, newspaper, okey, pendant, tea, WOOD } from './parts.ts';

const PI = Math.PI, NORTH = PI, SOUTH = 0, WEST = -PI / 2, EAST = PI / 2;
const H = 3.3, W = -4, E = 4, N = -5, S = 5;
const WALL = '#d9c48f', DADO = '#7a4e30', TRIM = '#5b3a25';

/** Middle of each table and what lies on it. Four chairs stand round every one. */
const TABLES: ReadonlyArray<{ x: number; z: number; game: 'tavla' | 'okey' | 'tea'; turn: number }> = [
  { x: -2.6, z: -3.35, game: 'tavla', turn: 0.04 }, { x: 0.15, z: -3.4, game: 'tea', turn: -0.06 },
  { x: -2.6, z: -0.85, game: 'okey', turn: 0.05 }, { x: 0.15, z: -0.8, game: 'tavla', turn: -0.03 }, { x: 2.55, z: 1.15, game: 'tea', turn: 0.08 },
];
const SIDES = [0, PI / 2, PI, -PI / 2];
/** Seat in front of the table side that `yaw` looks at. */
const seatAt = (x: number, z: number, yaw: number, out = 0.62): readonly [number, number] => [x + Math.sin(yaw) * out, z + Math.cos(yaw) * out];

const dado = { h: 1.15, mat: 'wood-painted', tint: DADO };
const plan: RoomPlan = {
  floors: [{ min: [W, N], max: [E, S], mat: 'terrazzo', tint: '#bfae92', h: H, ceiling: { mat: 'wood-painted', tint: '#e2d3ac', beams: 6 } }],
  walls: [
    { from: [E, N], to: [W, N], h: H, tint: WALL, trim: TRIM, dado: { ...dado, h: 0.75 }, openings: [{ x: 1.05, w: 0.96, h: 2.12, fit: 'hole' }, { x: 3.55, y: 0.8, w: 2.3, h: 1.75, frame: TRIM }, { x: 6.45, y: 0.8, w: 2.3, h: 1.75, frame: TRIM }] },
    { from: [W, N], to: [W, S], h: H, tint: WALL, trim: TRIM, dado },
    { from: [W, S], to: [E, S], h: H, tint: WALL, trim: TRIM, dado },
    { from: [E, S], to: [E, N], h: H, tint: WALL, trim: TRIM, dado },
  ],
};

const furniture: Furnishing[] = [
  ...TABLES.flatMap((t, n) => SIDES.map((side, i): Furnishing => {
    const [x, z] = seatAt(t.x, t.z, side + t.turn, 0.62 + ((n + i) % 3) * 0.03);
    return { kind: 'chair', at: [x, z], yaw: side + t.turn + ((n * 5 + i * 3) % 7 - 3) * 0.035, color: '#7a4c2c' };
  })),
  { kind: 'stove', at: [E - 0.02, -1.55], yaw: EAST, h: 2.5 },
  { kind: 'divan', at: [E - 0.02, 3.75], yaw: EAST, w: 2.1, color: '#8f3a2c' },
  { kind: 'picture', at: [W + 0.02, 1.62, -3.3], yaw: WEST, w: 0.62, h: 0.48, color: '#8fb1bd' },
  { kind: 'mirror', at: [W + 0.02, 1.5, -1.05], yaw: WEST, w: 0.55, h: 0.85 },
  { kind: 'picture', at: [W + 0.02, 1.62, 0.7], yaw: WEST, w: 0.44, h: 0.56, color: '#cbb98f' },
  { kind: 'picture', at: [E - 0.02, 1.7, 0.75], yaw: EAST, w: 0.5, h: 0.4, color: '#a9b88f' },
  { kind: 'clock', at: [0.95, 2.35, S - 0.02], yaw: SOUTH, w: 0.4 },
  { kind: 'coat-hooks', at: [E - 0.02, 1.78, -3.35], yaw: EAST, w: 1.0 },
  { kind: 'coffee-table', at: [2.45, 3.75], yaw: PI / 2, w: 0.9, d: 0.5 },
  { kind: 'plant', at: [W + 0.4, N + 0.4], h: 1.15, color2: '#4c7f3f' },
];

const NAMES: Record<Manner, LocalText> = {
  safe: { tr: 'Kapı al, sağlam oyna', en: 'Hold your points, play it safe' },
  bold: { tr: 'Taşı kır, kaç! (1 gelirse yandın)', en: 'Hit and run! (a 1 ruins you)' },
};
const HUSEYIN: LocalText = { tr: 'Hüseyin Amca', en: 'Uncle Hüseyin' };
const STAKE = 100;

/** Three rounds of dice against a man who has done nothing else since 1974. */
async function playTavla(ctx: GameContext, room: InteriorRoom, at: Vec3): Promise<void> {
  const { services, events } = ctx, dialog = services.tryGet('dialog'), economy = services.tryGet('economy');
  if (!dialog) return;
  const wins = Number(room.state.tavlaWins ?? 0);
  const first = await dialog.ask({
    speaker: HUSEYIN,
    text: wins ? { tr: `Geçen sefer şansın tuttu evlat. ${STAKE} liraya rövanş?`, en: `You were lucky last time, son. A rematch for ${STAKE} lira?` } : { tr: `Gel evlat, otur. Zar tutmak yok, ${STAKE} liraya bir el atalım.`, en: `Come, son, sit down. No fixing the dice. One game for ${STAKE} lira.` },
    options: [{ text: { tr: 'Aç tahtayı!', en: 'Set the board!' }, disabled: Boolean(economy && economy.money < STAKE) }, { text: { tr: 'Başka zaman amca', en: 'Another time, uncle' } }],
  });
  if (first !== 0) return;
  const dice = ctx.rng(`tavla/${wins}/${ctx.time.frame}`), roll = (): Throw => [dice.int(1, 6), dice.int(1, 6)], [x, y, z] = room.toWorld(at);
  let me = 0, him = 0, say: LocalText = { tr: 'Zarlar sende.', en: 'Your dice.' };
  for (let round = 1; round <= 3; round++) {
    const pick = await dialog.ask({ speaker: HUSEYIN, cancellable: false, text: { tr: `${say.tr}\nEl ${round}/3. Sen ${me}, ben ${him}.`, en: `${say.en}\nRound ${round} of 3. You ${me}, me ${him}.` }, options: [{ text: NAMES.safe }, { text: NAMES.bold }] });
    services.tryGet('audio')?.play('impact.wood', { position: { x, y, z }, volume: 0.35, rate: 1.7 });
    const mine = roll(), his = roll(), manner: Manner = pick === 1 ? 'bold' : 'safe', won = points(mine, manner);
    me += won;
    him += points(his, 'safe');
    say = won === 0 ? { tr: `Senin zar: ${callOf(mine)}. Yandı gülüm keten helva! Benimki ${callOf(his)}.`, en: `You threw ${callOf(mine)}. All gone! Mine is ${callOf(his)}.` } : { tr: `Senin zar: ${callOf(mine)}. Benimki ${callOf(his)}.`, en: `You threw ${callOf(mine)}. I have ${callOf(his)}.` };
  }
  const good = me > him;
  if (good) {
    room.state.tavlaWins = wins + 1;
    economy?.earn(STAKE, 'job:tavla');
  } else if (me < him) economy?.spend(STAKE, 'job:tavla');
  const end: LocalText = good ? { tr: `${me} - ${him}. Helal olsun, usta çıktın! Çaylar benden.`, en: `${me} to ${him}. Well played, you are a master! The tea is on me.` }
    : me === him ? { tr: `${me} - ${him}. Berabere. Kimse kazanmadı, çay kazandı.`, en: `${me} to ${him}. A draw. Nobody won but the tea.` }
      : { tr: `${me} - ${him}. Mars olmadığına şükret. Koltuğunun altına tahtayı da al git!`, en: `${me} to ${him}. Be glad it was no gammon. Take the board home and practise!` };
  if (good) services.tryGet('inventory')?.add('tea');
  events.emit('ui:subtitle', { speaker: 'Hüseyin Amca', text: { tr: `${say.tr} ${end.tr}`, en: `${say.en} ${end.en}` }, seconds: 6 });
}

const HEADLINES: readonly LocalText[] = [
  { tr: '“Martı, vapurda simit kapan yolcudan şikâyetçi oldu.”', en: '“Gull files complaint against ferry passenger who would not share his simit.”' },
  { tr: '“Köprü trafiğinde doğan bebeğe Köprü adı verildi.”', en: '“Baby born in bridge traffic is named Bridge.”' },
  { tr: '“Balat’ta kedi muhtar seçildi, ilk icraat: öğle uykusu.”', en: '“Cat elected headman in Balat. First act: an afternoon nap.”' },
  { tr: '“Lodos geliyor: Şapkasını seven evde kalsın.”', en: '“Southerly gale ahead: if you love your hat, stay at home.”' },
  { tr: '“Uzmanlar uyardı: Çaya üçüncü şeker olmaz.”', en: '“Experts warn: no third sugar in your tea.”' },
];

export default {
  id: 'tea-house',
  name: { tr: 'Kıraathane', en: 'Tea house' },
  size: { x: 8.6, y: 3.6, z: 10.6 },
  spawn: { position: [2.95, 0.02, N + 0.85], yaw: PI },
  view: { scene: 'street', height: 1.5, headingDeg: 20 },
  ambience: 'people.cafe',
  plan,
  furniture,

  build(b) {
    for (const t of TABLES) b.at({ x: t.x, z: t.z, ry: t.turn }, (c) => {
      gameTable(c);
      c.at(0, 0.742, 0, (k) => {
        if (t.game === 'tavla') k.at({ ry: PI / 2 }, backgammon);
        if (t.game === 'okey') okey(k);
        for (const side of SIDES) if (t.game !== 'tavla' || side % PI) tea(k, Math.sin(side + 0.62) * 0.36, 0, Math.cos(side + 0.62) * 0.36, side ? 0.6 : 1);
        if (t.game === 'tea') k.at({ x: 0.03, z: 0.02, ry: 0.5, s: 0.8 }, newspaper);
      });
    });
    // Tea corner: counter across the back, boiler and glasses at the wall behind it.
    b.at({ x: -1.75, z: 2.75 }, (c) => counter(c, 3.2));
    b.mat('wood-dark', WOOD).box(3.4, 0.86, 0.5, { x: -2.25, z: S - 0.27 }).mat('marble', '#e6e1d6').box(3.44, 0.035, 0.54, { x: -2.25, y: 0.86, z: S - 0.28, bevel: 0.008 }).collideBox(3.44, 1.4, 0.54, { x: -2.25, z: S - 0.28 });
    b.at(-2.95, 0.895, S - 0.02, boiler);
    b.at({ x: W + 0.24, y: 0, z: 2.75 }, (c) => c.collideBox(0.7, 1, 0.5));
    for (const y of [1.62, 1.95, 2.28]) b.at(-1.2, y, S - 0.02, (c) => glassShelf(c, 1.7));
    // A deep steel basin with the glasses that have just come back.
    b.at(-1.15, 0.897, S - 0.29, (c) => {
      c.mat('steel').box(0.6, 0.012, 0.4, { bevel: 0.004 }).mat('metal-painted', '#6d7478').box(0.52, 0.004, 0.32, { y: 0.0115 }).mat('chrome').tube([[0, 0, 0.17], [0, 0.26, 0.17], [0, 0.29, 0.1], [0, 0.24, 0.05]], 0.011);
      for (let i = 0; i < 9; i++) tea(c, -0.19 + (i % 5) * 0.09, 0.014, -0.09 + Math.floor(i / 5) * 0.11, 0);
    });
    // Newspaper table by the window and more papers on hooks.
    for (let i = 0; i < 3; i++) b.at({ x: W + 0.03 + i * 0.012, y: 1.95 - i * 0.02, z: 1.55 + i * 0.13, rx: 0, rz: -PI / 2 }, newspaper);
    for (const [x, z] of [[-2.6, -3.35], [0.15, -3.4], [-2.6, -0.85], [0.15, -0.8], [2.55, 1.15]] as const) b.at(x, H - 0.1, z, (c) => pendant(c, 0.85));
    b.at(-1.75, H - 0.1, 3.4, (c) => pendant(c, 0.8));
    // Price board and house rules.
    b.at({ x: -1.2, y: 2.5, z: S - 0.03 }, (c) => c.mat('wood-dark', TRIM).box(1.24, 0.5, 0.02, { z: -0.01, bevel: 0.006 }));
    b.sign('ÇAY 30 · ORALET 35 · KAHVE 110', 1.14, 0.2, { x: -1.2, y: 2.75, z: S - 0.055, background: '#20302a', color: '#f3ead2', font: 'serif', glow: 0.25 });
    b.sign('VERESİYE YOK', 1.14, 0.18, { x: -1.2, y: 2.54, z: S - 0.055, background: '#20302a', color: '#e9b45a', font: 'serif', glow: 0.25 });
    b.sign('MUHABBET KIRAATHANESİ', 2.5, 0.34, { x: 2.35, y: 2.62, z: S - 0.03, background: '#7a1f1c', color: '#f6e7bd', font: 'display', glow: 0.3 });

    const f = (name: string, x: number, y: number, z: number, yaw = 0): void => void b.anchor(`fixture.${name}`, [x, y, z], yaw);
    f('door', 2.95, 0, N + 0.02, NORTH);
    TABLES.forEach((t, n) => SIDES.forEach((side, i) => {
      // The regulars have taken two chairs at the first tables.
      if ((n === 0 || n === 2) && i % 2 === 0) return;
      const [x, z] = seatAt(t.x, t.z, side + t.turn);
      f(`seat.t${n}.${i}`, x, 0.47, z, side + t.turn);
    }));
    f('seat.divan', 3.55, 0.47, 3.35, EAST);
    f('seat.divan.2', 3.55, 0.47, 4.15, EAST);
    f('radio', -0.65, 0.895, S - 0.17);
    f('cat', 3.35, 0.47, 4.62, 1.2);
    f('lamp-wall.back', W + 0.02, 2.2, 2.2, WEST);
    f('lamp-wall.back.2', E - 0.02, 2.2, 2.3, EAST);
    f('switch.back', 2.2, 1.3, N + 0.02, NORTH);
    f('daylight.front', 0.45, 1.7, N + 0.7);
    f('daylight.side', -2.45, 1.7, N + 0.7);
  },

  npcs: [
    { archetype: 'tea-seller', position: [-1.9, 0.02, 3.55], yaw: 0, activity: 'sell' },
    { archetype: 'elder-man', position: [-2.6, 0.02, -3.97], yaw: PI, activity: 'sit-tea' },
    { archetype: 'elder-man', position: [-2.6, 0.02, -2.73], yaw: 0, activity: 'sit' },
    { archetype: 'elder-man', position: [-2.6, 0.02, -1.47], yaw: PI, activity: 'sit' },
    { archetype: 'worker', position: [-2.6, 0.02, -0.23], yaw: 0, activity: 'sit-tea' },
  ],

  interactables: (ctx, room) => {
    const table = TABLES[0]!, at: Vec3 = [table.x + 0.45, 0.9, table.z];
    let paper = 0;
    return [
      { id: 'tavla', position: { x: at[0], y: at[1], z: at[2] }, radius: 1.5, priority: 2, prompt: { tr: 'Tavla oyna', en: 'Play backgammon' }, detail: { tr: `Hüseyin Amca, eli ${STAKE} ₺`, en: `Uncle Hüseyin, ${STAKE} ₺ a game` }, use: () => playTavla(ctx, room, at) },
      {
        id: 'tea', position: { x: -1.9, y: 1.1, z: 2.5 }, radius: 1.5, prompt: { tr: 'Çay al', en: 'Get a tea' }, detail: { tr: 'Tavşan kanı', en: 'Red as rabbit’s blood' },
        use: () => {
          const { economy, inventory, audio } = { economy: ctx.services.tryGet('economy'), inventory: ctx.services.tryGet('inventory'), audio: ctx.services.tryGet('audio') };
          if (economy && !economy.spend(economy.price?.('tea') ?? 30, 'buy:tea')) return ctx.events.emit('ui:toast', { text: { tr: 'Paran yetmiyor. Duvardaki yazıyı da okudun.', en: 'Not enough money. And you have read the sign: no credit.' } });
          inventory?.add('tea');
          const [x, y, z] = room.toWorld([-1.9, 1.1, 2.7]);
          audio?.play('home.tea-spoon', { position: { x, y, z } });
          ctx.events.emit('ui:subtitle', { speaker: 'Çaycı Rıza', text: { tr: 'Taze demledim abi, afiyet olsun.', en: 'Freshly brewed. Enjoy.' }, seconds: 3 });
        },
      },
      {
        id: 'paper', position: { x: W + 0.2, y: 1.5, z: 1.7 }, radius: 1.3, prompt: { tr: 'Gazeteye bak', en: 'Read the paper' },
        use: () => {
          ctx.services.tryGet('audio')?.play('body.cloth', { volume: 0.4 });
          ctx.events.emit('ui:subtitle', { speaker: 'Mahalle Postası', text: HEADLINES[paper++ % HEADLINES.length]!, seconds: 6 });
        },
      },
    ];
  },
} satisfies InteriorDef;
